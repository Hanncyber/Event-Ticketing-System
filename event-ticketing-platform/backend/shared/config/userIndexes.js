const User = require("../models/users");

module.exports = async function ensureUserIndexes() {
    // Keep uniqueness enforced while replacing the original email-only index.
    await User.createIndexes();
    const indexes = await User.listIndexes();

    for (const index of indexes) {
        const isEmailOnly = index.key.email === 1 && Object.keys(index.key).length === 1;
        if (!index.unique || !isEmailOnly) continue;

        try {
            await User.collection.dropIndex(index.name);
        } catch (error) {
            // Another backend instance may have removed the index during startup.
            if (error.code !== 27) throw error;
        }
    }
};
