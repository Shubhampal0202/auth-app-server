const { SESClient, SendEmailCommand } = require("@aws-sdk/client-ses");

const client = new SESClient({
  region: "ap-south-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY,
    secretAccessKey: process.env.AWS_SECRET_KEY,
  },
});

const sendEmail = async (subject, email, bodyHtml) => {
  try {
    const command = new SendEmailCommand({
      Source: process.env.EMAIL_FROM,
      Destination: {
        ToAddresses: [email],
      },
      Message: {
        Subject: { Data: subject },
        Body: {
          Html: { Data: bodyHtml },
        },
      },
    });

    await client.send(command);
  } catch (err) {
    err.isEmailError = true;
    throw err;
  }
};

module.exports = { sendEmail };
