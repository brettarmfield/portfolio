const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const outputDir = path.join(__dirname, 'portfolio-data');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

function downloadFile(url, filepath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(filepath);
    
    protocol.get(url, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(filepath, () => {});
      reject(err);
    });
  });
}

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  const galleries = [
    '2019-canada-thailand-hamo',
    '2017-sa',
    'south-africa',
    '2014-global',
    '2021-into-van-life',
    'italy-europe',
    'lockdown-1',
    '2017-us',
    'australia'
  ];
  
  for (const gallery of galleries) {
    const galleryUrl = `https://brettarmfield.myportfolio.com/${gallery}`;
    const galleryDir = path.join(outputDir, gallery);
    
    if (!fs.existsSync(galleryDir)) {
      fs.mkdirSync(galleryDir, { recursive: true });
    }
    
    console.log(`\nProcessing: ${gallery}`);
    
    try {
      await page.goto(galleryUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      
      // SCROLL TO TRIGGER LAZY LOADING
      console.log(`  Scrolling to load full resolution images...`);
      await page.evaluate(() => {
        return new Promise((resolve) => {
          let lastHeight = document.body.scrollHeight;
          const interval = setInterval(() => {
            window.scrollBy(0, window.innerHeight);
            const newHeight = document.body.scrollHeight;
            if (newHeight === lastHeight) {
              clearInterval(interval);
              resolve();
            }
            lastHeight = newHeight;
          }, 500);
        });
      });
      
      // Wait for images to fully load
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Save HTML
      const html = await page.content();
      fs.writeFileSync(path.join(galleryDir, 'index.html'), html);
      console.log(`  ✓ Saved HTML`);
      
      // Get all image URLs - NOW they should be full res after scrolling
      const images = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        const urls = new Set();
        
        imgs.forEach(img => {
          // Get src
          if (img.src && img.src.length > 100) urls.add(img.src); // Full URLs are longer
          
          // Get data-src
          if (img.getAttribute('data-src')) urls.add(img.getAttribute('data-src'));
          
          // Get srcset (pick the largest)
          if (img.srcset) {
            const sources = img.srcset.split(',');
            const largest = sources[sources.length - 1].trim().split(' ')[0];
            if (largest) urls.add(largest);
          }
        });
        
        return Array.from(urls).filter(url => 
          url && url.includes('myportfolio') && !url.includes('logo')
        );
      });
      
      console.log(`  Found ${images.length} images`);
      
      // Download each image
      for (let i = 0; i < images.length; i++) {
        const imgUrl = images[i];
        const ext = path.extname(new URL(imgUrl).pathname) || '.jpg';
        const filename = `image-${i + 1}${ext}`;
        const filepath = path.join(galleryDir, filename);
        
        try {
          await downloadFile(imgUrl, filepath);
          const stats = fs.statSync(filepath);
          const sizeKB = (stats.size / 1024).toFixed(2);
          console.log(`  ✓ Downloaded: ${filename} (${sizeKB} KB)`);
        } catch (err) {
          console.log(`  ✗ Failed: ${filename}`);
        }
      }
      
    } catch (err) {
      console.log(`  ✗ Error processing ${gallery}: ${err.message}`);
    }
  }
  
  console.log('\n✓ Download complete! Check the "portfolio-data" folder.');
  await browser.close();
})();