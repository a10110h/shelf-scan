# Shelf Scan

A live camera page that reads store shelf-tag barcodes (Code 39) as you walk an aisle and marks each one on screen.

- Reader: the browser's built-in `BarcodeDetector` (Android Chrome); backup is [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.8 (MIT), bundled in `vendor/`.
- No data is stored here. The list of tags to look for arrives in the link fragment (`#d=`), and results go back in a link fragment (`#scan=`) to a claude.ai page. Fragments are never sent to a server.
- Works offline once opened (service worker).

Licenses: this page MIT; zxing-wasm MIT (see vendor/LICENSE-zxing-wasm); zxing-cpp Apache-2.0.
