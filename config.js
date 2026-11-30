// 部署完 Apps Script 之後，將「網頁應用程式」網址（/exec 結尾）貼入 API。
// 留空嘅話網頁會用 data.json（唯讀）。
window.YTP = {
  API: 'https://script.google.com/macros/s/AKfycbx1ksYIqkrv9XrwK771TRBtYave3CRDSZyfDFbnUMyEy-Zf_aOrvMy3aPj2cWXBpmFo/exec',
  PAY: {
    payme:  { link: 'https://qr.payme.hsbc.com.hk/1/TBsRwvbr8upgShEtBHXH5X', qr: 'payme.webp' },
    alipay: { link: 'https://render.alipay.com/p/yuyan/180020010001270667/landing/income.html?qrcode=https://qr.alipay.hk/281004010492sf4k7Rcrs304Ww1jBIDv4q3H', qr: 'alipay.webp' }
  }
};
