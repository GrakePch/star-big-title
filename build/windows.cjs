// Use moderate compression for the single-file portable build.
process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ??= '4'
module.exports = {
  appId: 'StarCinema.Desktop',
  productName: 'STAR CINEMA',
  extraMetadata: {
    name: 'star-cinema',
    productName: 'STAR CINEMA',
    main: 'src/release.cjs',
    description: 'Rogue One location titles and Flight Systems HUD overlay for Star Citizen',
    scripts: undefined,
  },
  electronDist: require('node:path').dirname(require('electron')),
  npmRebuild: false,
  directories: { output: 'dist' },
  files: [
    'LICENSE', 'THIRD_PARTY_NOTICES.txt',
    'src/{release,release-preload,preferences,title-options,passphrase,stream,telemetry,titles,quantum-zoom,game-window,replay-key,overlay,overlay-preload}.cjs',
    'src/{overlay.html,overlay.css,overlay.js,arrival.wav}',
    'src/data/{locations.json,ship_names.json}',
    'src/widgets/{flight-hud.js,ship-3d.js}',
    'src/assets/models/holo/*.glb',
    'src/settings/{app.ico,mark.svg,index.html,style.css,bundle.js,LICENSES.txt}',
    'sdk/{LICENSE,NOTICE,sc/**/*.proto}',
    'node_modules/three/build/**/*',
    'node_modules/three/examples/jsm/**/*',
    '!node_modules/koffi/{src/core,src/cnoke,doc,vendor}/**/*',
  ],
  asarUnpack: [
    'node_modules/@koromix/koffi-win32-x64/**/*',
    'src/assets/models/holo/**/*',
  ],
  win: {
    icon: 'src/settings/app.ico',
    target: ['portable', 'zip'],
    artifactName: 'STAR-CINEMA-${version}-win-x64.${ext}',
  },
  portable: { requestExecutionLevel: 'user', unpackDirName: true },
}
