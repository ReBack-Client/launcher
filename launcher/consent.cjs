'use strict';
const fs = require('node:fs');
const path = require('node:path');

// The installer records only the explicit opt-in. Missing or unreadable means offline.
function onlineAllowed(root) {
  try {
    const file = path.join(root, 'online.enabled');
    const info = fs.lstatSync(file);
    return info.isFile() && info.size === 10 && fs.readFileSync(file, 'utf8') === 'enabled-v1';
  } catch {
    return false;
  }
}
module.exports = {onlineAllowed};
