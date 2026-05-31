const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  console.log('Navigating to portfolio...');
  await page.goto('https://brettarmfield.myportfolio.com/', {
    waitUntil: 'networkidle2'
  });
  
  console.log('Waiting for gallery to load...');
  await new Promise(resolve => setTimeout(resolve, 5000));
  
  const links = await page.evaluate(() => {
    const anchors = Array.from(document.querySelectorAll('a.project-cover'));
    return anchors.map(a => a.href).filter(href => href);
  });
  
  console.log(`Found ${links.length} gallery pages:`);
  links.forEach((link, i) => console.log(`${i + 1}. ${link}`));
  
  fs.writeFileSync('gallery-links.txt', links.join('\n'));
  console.log('\nLinks saved to gallery-links.txt');
  
  await browser.close();
})();
