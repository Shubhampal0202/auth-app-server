const cloudinary = require("../config/cloudinary")
async function uploadImage(fileBuffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "auth/user/profile-pics",
      },

      (err, result) => {
        if (err) {
          return reject(err);
        }
        resolve(result);
      },
    );
    stream.end(fileBuffer);
  });
}
module.exports = uploadImage;
