// Metro: cho phép import thư viện dùng chung ../ui-common (quy tắc 1 của Development view).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const uiCommon = path.resolve(projectRoot, '../ui-common');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [...(config.watchFolders ?? []), uiCommon];
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules ?? {}),
  '@ehub/ui-common': path.join(uiCommon, 'src'),
};
config.resolver.nodeModulesPaths = [path.join(projectRoot, 'node_modules')];

module.exports = config;
