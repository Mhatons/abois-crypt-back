const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'mosesemray@gmail.com',
    pass: 'kshf jpbi axhp gscy',
  },
});

transporter.sendMail({
  from: '"Test" <mosesemray@gmail.com>',
  to: 'calib.vega@dsitip.com',
  subject: 'Test Email',
  text: 'If you see this, email is working!',
}, (err, info) => {
  if (err) {
    console.error('Error:', err);
  } else {
    console.log('Email sent:', info.response);
  }
});