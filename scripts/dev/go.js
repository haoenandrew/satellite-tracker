/* 開發工具:重新整理後一次載入全部工具並進太陽系模式 */
await solOpen(); await import('/scripts/dev/boot.js?' + Date.now()); await import('/scripts/dev/lv.js?' + Date.now()); await import('/scripts/dev/audit.js?' + Date.now());
