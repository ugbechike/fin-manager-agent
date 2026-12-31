const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Node's watcher works in sandboxed development environments without a system daemon.
config.resolver.useWatchman = false;
module.exports = config;
