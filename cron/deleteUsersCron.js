const cron = require("node-cron");
const { User } = require("../model/userSchema");
cron.schedule("0 0 * * *", async () => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    await User.deleteMany({
      isDeleted: true,
      deletedAt: { $lte: sevenDaysAgo },
    });
  } catch (err) {
    console.error(err);
  }
});
