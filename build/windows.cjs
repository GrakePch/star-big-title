// Use moderate compression for the single-file portable build.
process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ??= '4'
module.exports = {
  appId:'StarBigTitle.Desktop',
  productName:'Star Big Title',
  extraMetadata:{
    name:'star-big-title', productName:'Star Big Title', main:'src/release.cjs',
    description:'Location titles for Star Citizen', scripts:undefined,
  },
  // Electron may defer the runtime download until first use after npm ci.
  electronDist:require('node:path').dirname(require('electron')),
  npmRebuild:false,
  directories:{ output:'dist' },
  files:[
    'LICENSE','THIRD_PARTY_NOTICES.txt',
    'src/{release,release-preload,preferences,title-options,passphrase,stream,telemetry,titles,quantum-zoom,game-window,replay-key,overlay,overlay-preload}.cjs',
    'src/{overlay.html,overlay.css,overlay.js,arrival.wav,data/locations.json}',
    'src/settings/{app.ico,mark.svg,index.html,style.css,crusader.webp,bundle.js,LICENSES.txt}',
    'sdk/{LICENSE,NOTICE,sc/**/*.proto}',
    '!node_modules/koffi/{src/core,src/cnoke,doc,vendor}/**/*',
  ],
  asarUnpack:['node_modules/@koromix/koffi-win32-x64/**/*'],
  win:{ icon:'src/settings/app.ico', target:['portable','zip'], artifactName:'Star-Big-Title-${version}-win-x64.${ext}' },
  // With electron-builder 26.18 this leaves UNPACK_DIR_NAME unset. Each
  // invocation extracts into a fresh NSIS directory before taking the app lock.
  portable:{ requestExecutionLevel:'user', unpackDirName:true },
}
