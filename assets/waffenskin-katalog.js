const collections = [
  ['premium', 'eUpdate Studio', [], [
    ['signature-gold', 'Signature Gold', 'titan', 'polished', 'livery', ['#100e12', '#b67814', '#fff0aa', '#ffcc23'], { studio: 'signature', angle: -14, scale: 1.15 }],
    ['purple-strike', 'Purple Strike', 'panels', 'neon', 'reactor', ['#120b1e', '#781ad9', '#ecb5ff', '#be42ff'], { studio: 'vivid', scale: .88 }],
    ['ice-blue', 'Ice Blue', 'glas', 'gloss', 'facets', ['#091725', '#12607c', '#cefbff', '#09dcf5'], { studio: 'vivid', angle: 12, scale: 1.39 }],
    ['red-inferno', 'Red Inferno', 'harz', 'gloss', 'livery', ['#1a0d13', '#922b32', '#ffc6a1', '#ff4143'], { studio: 'vivid', angle: -17, scale: 1.12 }],
    ['ghost-white', 'Ghost White', 'keramik', 'satin', 'panels', ['#303847', '#c4c9d3', '#ffffff', '#b3c9e6'], { studio: 'porcelain', angle: 11, scale: 1.18 }],
    ['dark-carbon', 'Dark Carbon', 'carbon', 'satin', 'hatch', ['#0c0d12', '#22252c', '#bbbdca', '#858e9f'], { studio: 'graphite', angle: 22, scale: 1.02 }],
    ['street-edition', 'Street Edition', 'keramik', 'neon', 'spray', ['#130f28', '#8e36d6', '#7bf4ed', '#fb64cb'], { studio: 'street', angle: -17, scale: 1.48 }],
    ['chrome-edition', 'Chrome Edition', 'titan', 'polished', 'prism', ['#161e2c', '#8897ae', '#ffffff', '#c2d7fe'], { studio: 'chrome', angle: 12, scale: 1.36 }],
  ]],
  ['neon', 'Reaktor & Neon', [
    ['nachtraster', 'Nachtraster', 'panels', 'neon', 'grid', ['#100f26', '#722eea', '#ff6dff', '#31e8e1'], { angle: -13, scale: .76 }],
    ['jadepuls', 'Jadepuls', 'harz', 'neon', 'circuits', ['#062a24', '#1b9d68', '#c4ff7c', '#32edbf'], { angle: 3, scale: 1.26 }],
    ['pinkfrequenz', 'Pinkfrequenz', 'glas', 'neon', 'warp', ['#160a29', '#d10b68', '#ff9ded', '#7139ff'], { angle: -17, scale: 1.12 }],
    ['uv-kacheln', 'UV-Kacheln', 'keramik', 'satin', 'blocks', ['#211143', '#7940e7', '#c9a7ff', '#43fcab'], { angle: 19, scale: 1.24 }],
    ['cyanfaeden', 'Cyanfäden', 'titan', 'neon', 'waves', ['#051f33', '#106ac8', '#75fff8', '#2fedf6'], { angle: -12, count: 7 }],
  ], [
    ['reaktorgruen', 'Reaktorgrün', 'panels', 'neon', 'reactor', ['#090f0c', '#548414', '#dcff64', '#9df22c'], { scale: 1.18 }],
    ['giftstrom', 'Giftstrom', 'harz', 'neon', 'marbling', ['#0d180c', '#398d18', '#d5ff54', '#49e882'], { angle: -15, scale: .86 }],
    ['plasma-bus', 'Plasma-Bus', 'panels', 'neon', 'livery', ['#101241', '#4016e6', '#b8fffe', '#00c8ff'], { angle: -16, scale: 1.45, phase: .18 }],
    ['lichtbogen', 'Lichtbogen', 'carbon', 'neon', 'shock', ['#090d20', '#1f55eb', '#e2fffb', '#24c8ff'], { angle: 7, scale: 1.28 }],
    ['rotalarm', 'Rotalarm', 'panels', 'neon', 'reactor', ['#160d16', '#9b1a2e', '#ffe1d8', '#ff3f49'], { angle: 3, scale: .78, phase: -.17 }],
  ]],
  ['metall', 'Chrom & Titan', [
    ['kupferkante', 'Kupferkante', 'titan', 'polished', 'livery', ['#23242a', '#9b4b25', '#ffd3a2', '#bc5f37'], { angle: 16, scale: .86, phase: -.12 }],
    ['buerststahl', 'Bürststahl', 'titan', 'polished', 'prism', ['#384757', '#859eb7', '#e9faff', '#465260'], { angle: -1, scale: .72 }],
    ['dunkle-bronze', 'Dunkle Bronze', 'carbon', 'polished', 'panels', ['#211b23', '#815034', '#ffc473', '#7d423b'], { angle: 10, scale: 2.76 }],
    ['anlaufblau', 'Anlaufblau', 'titan', 'polished', 'prism', ['#081537', '#163ee3', '#ef91ff', '#20d3e5'], { angle: -29, scale: 1.23, phase: .24 }],
    ['rose-aluminium', 'Rosé-Aluminium', 'titan', 'polished', 'bands', ['#542934', '#e5809a', '#fff0de', '#eec28f'], { angle: 35, width: .86, scale: 2.96 }],
  ], [
    ['spiegelchrom', 'Spiegelchrom', 'titan', 'polished', 'prism', ['#262832', '#46596c', '#f2fcff', '#c2d3ea'], { angle: 13, scale: 2.1, phase: -.21 }],
    ['titanfeuer', 'Titanfeuer', 'titan', 'polished', 'warp', ['#140e27', '#3412a4', '#ffe2ab', '#fb7935'], { angle: -29, scale: 1.77 }],
    ['quecksilber', 'Quecksilber', 'harz', 'polished', 'marbling', ['#131d33', '#617286', '#fcfaff', '#b5ccdc'], { angle: -9, scale: 2.1 }],
    ['schwarz-opal', 'Schwarzopal', 'glas', 'polished', 'facets', ['#100d25', '#562f9c', '#84ffc9', '#d859fa'], { angle: 16, scale: 2.36 }],
    ['regenbogentitan', 'Regenbogentitan', 'titan', 'polished', 'prism', ['#1a1043', '#cb2686', '#a6ffd8', '#ffcc35'], { angle: 27, scale: 1.6, phase: .13 }],
  ]],
  ['frost', 'Frost & Kristall', [
    ['frostlinien', 'Frostlinien', 'glas', 'gloss', 'facets', ['#183354', '#3d92b8', '#efffff', '#4bc6f0'], { angle: 15, scale: 1.42 }],
    ['schneestaub', 'Schneestaub', 'keramik', 'satin', 'spray', ['#5f839a', '#acebf2', '#fffcf9', '#4f9eea'], { angle: -6, scale: .82 }],
    ['eiswellen', 'Eiswellen', 'harz', 'gloss', 'waves', ['#17314e', '#4fb0f3', '#d1fffd', '#4055c9'], { angle: 6, count: 7, scale: 1.62 }],
    ['polarlicht', 'Polarlicht', 'harz', 'gloss', 'nebula', ['#0b213d', '#06a6a1', '#bcfc83', '#8368ff'], { angle: -17, scale: 1.2 }],
    ['gletscherbruch', 'Gletscherbruch', 'glas', 'gloss', 'cracks', ['#23566b', '#66c4da', '#dbfffd', '#83fcff'], { angle: 21, scale: 1.86 }],
  ], [
    ['diamantstaub', 'Diamantstaub', 'glas', 'polished', 'stars', ['#314468', '#78a2ca', '#ffffff', '#c0effc'], { angle: 0, scale: 1.08 }],
    ['eisblitz', 'Eisblitz', 'glas', 'neon', 'shock', ['#143454', '#216dba', '#e3f9ff', '#8dfdff'], { angle: 14, scale: .65 }],
    ['nullpunkt', 'Nullpunkt', 'panels', 'polished', 'livery', ['#172333', '#327bdb', '#eceef1', '#66dce8'], { angle: -18, scale: 1.85, phase: .12 }],
    ['arktisglas', 'Arktisglas', 'glas', 'gloss', 'prism', ['#22597c', '#3ec4df', '#ffffff', '#aeeae5'], { angle: 28, scale: 1.9 }],
    ['aquamarin', 'Aquamarin', 'harz', 'gloss', 'marbling', ['#0a3b42', '#13a68c', '#caffea', '#93ffca'], { angle: 16, scale: 1.15 }],
  ]],
  ['glut', 'Glut & Plasma', [
    ['glutadern', 'Glutadern', 'glas', 'neon', 'cracks', ['#1c0c17', '#761a25', '#ff8d33', '#ff2f29'], { angle: 13, scale: .84 }],
    ['orange-kontur', 'Orange Kontur', 'panels', 'neon', 'contours', ['#20121a', '#b03819', '#fff7ad', '#ff7528'], { angle: -26, scale: 1.26 }],
    ['sonnenringe', 'Sonnenringe', 'titan', 'gloss', 'rings', ['#451a25', '#c7331b', '#ffe28f', '#ff6f2a'], { angle: -31, count: 5, scale: 1.76 }],
    ['korallenwelle', 'Korallenwelle', 'harz', 'gloss', 'warp', ['#631a3f', '#ee3874', '#fec09e', '#fe725e'], { angle: 20, scale: 1.57 }],
    ['terrakotta', 'Terrakotta', 'keramik', 'satin', 'camo', ['#542e2a', '#ba613a', '#f6b982', '#733a39'], { angle: -7, scale: 1.22 }],
  ], [
    ['magmafluss', 'Magmafluss', 'harz', 'neon', 'marbling', ['#250c18', '#a11729', '#ffda65', '#ff4e1e'], { angle: -10, scale: 1.48 }],
    ['feueropal', 'Feueropal', 'glas', 'polished', 'facets', ['#431d29', '#c0392d', '#ffe398', '#ff6fc6'], { angle: -31, scale: 1.62 }],
    ['sturmflamme', 'Sturmflamme', 'carbon', 'neon', 'shock', ['#1e1420', '#b92d26', '#fff89a', '#ff5719'], { angle: -16, scale: 1.42 }],
    ['nachtbrand', 'Nachtbrand', 'panels', 'neon', 'reactor', ['#140f16', '#7e3125', '#fff0b9', '#ff8a25'], { angle: -6, scale: 1.55, phase: .23 }],
    ['lavakeramik', 'Lavakeramik', 'keramik', 'satin', 'livery', ['#301d27', '#ef422a', '#ffd894', '#fca32c'], { angle: 23, scale: 1.64, phase: -.23 }],
  ]],
  ['eupdate', 'Schwarz & Gold', [
    ['schwarzgold', 'Schwarzgold', 'carbon', 'polished', 'livery', ['#0b1019', '#a96c1a', '#fff0ad', '#e0a735'], { angle: 17, scale: 1.48 }],
    ['goldsplitter', 'Goldsplitter', 'glas', 'polished', 'chips', ['#181119', '#7a461b', '#ffec98', '#dea240'], { angle: -32, scale: 2.35 }],
    ['gelbes-raster', 'Gelbes Raster', 'panels', 'neon', 'grid', ['#171b16', '#898a15', '#faff89', '#dfed27'], { angle: -7, scale: .92 }],
    ['schachgold', 'Schachgold', 'carbon', 'polished', 'checks', ['#191822', '#b17b34', '#fff1ac', '#5d3f26'], { angle: 31, scale: 1.53 }],
    ['asphaltgelb', 'Asphaltgelb', 'keramik', 'satin', 'panels', ['#14212b', '#ffa719', '#ffef7d', '#6c4b23'], { angle: -16, scale: 2.12 }],
  ], [
    ['goldbogen', 'Goldbogen', 'titan', 'polished', 'warp', ['#1d141f', '#a65618', '#fff0c6', '#ffc531'], { angle: 19, scale: 1.93 }],
    ['porzellangold', 'Porzellangold', 'keramik', 'gloss', 'livery', ['#9d988f', '#ede4d6', '#fffdf0', '#cb8137'], { angle: -27, scale: 1.37, phase: .18 }],
    ['blitzgelb', 'Blitzgelb', 'carbon', 'neon', 'shock', ['#191b1e', '#8d6b16', '#fffabd', '#fff020'], { angle: 17, scale: .88 }],
    ['bernsteinharz', 'Bernsteinharz', 'harz', 'gloss', 'marbling', ['#3f241d', '#d17529', '#fff3b7', '#ffbd3c'], { angle: -22, scale: 1.7 }],
    ['carbonkrone', 'Carbonkrone', 'carbon', 'polished', 'reactor', ['#101119', '#66472c', '#ffe399', '#ba8d3a'], { angle: -3, scale: .82, phase: -.12 }],
  ]],
  ['geometrie', 'Rennsport & Geometrie', [
    ['waben', 'Waben', 'carbon', 'gloss', 'hexagons', ['#132f42', '#086aa5', '#a5fff4', '#34ecbf'], { angle: 4, scale: .71 }],
    ['schraegflaechen', 'Schrägflächen', 'keramik', 'satin', 'livery', ['#221538', '#d43940', '#ffd4b4', '#ff7935'], { angle: -33, scale: 2.02, phase: .15 }],
    ['faltlinien', 'Faltlinien', 'titan', 'polished', 'facets', ['#201930', '#724ac5', '#dbe0ff', '#36bdb8'], { angle: 24, scale: 2.24 }],
    ['versatz', 'Versatz', 'panels', 'satin', 'panels', ['#164145', '#1899a3', '#ffd497', '#d5623d'], { angle: -17, scale: 2.67 }],
    ['rautenfeld', 'Rautenfeld', 'keramik', 'gloss', 'checks', ['#252736', '#88443a', '#fff3de', '#e8663a'], { angle: 43, scale: .88 }],
  ], [
    ['pitlane', 'Pitlane', 'carbon', 'gloss', 'livery', ['#0d2137', '#2785d9', '#eef8ff', '#fc6043'], { angle: 29, scale: 1.65, phase: -.24 }],
    ['hitzeschild', 'Hitzeschild', 'panels', 'polished', 'hexagons', ['#160e1d', '#a73526', '#ffe077', '#fa622c'], { angle: 19, scale: 1.28 }],
    ['keramikviolett', 'Keramikviolett', 'keramik', 'satin', 'blocks', ['#36255d', '#aa78ff', '#eee5ff', '#fd619b'], { angle: 19, scale: 1.87 }],
    ['speedline', 'Speedline', 'titan', 'polished', 'warp', ['#0e3d43', '#007e81', '#a6fdf1', '#44f74a'], { angle: 15, scale: 1.48 }],
    ['schraeglicht', 'Schräglicht', 'panels', 'neon', 'bands', ['#230d34', '#7c32e3', '#fce7ff', '#fd4c99'], { angle: -54, width: .44, scale: 1.67 }],
  ]],
  ['retro', 'Arcade & Retro', [
    ['pixelmeer', 'Pixelmeer', 'keramik', 'satin', 'blocks', ['#12345e', '#2186c7', '#8fffea', '#22d4c8'], { angle: 0, scale: .67 }],
    ['kassettenstreifen', 'Kassettenstreifen', 'carbon', 'gloss', 'livery', ['#27273a', '#ed7752', '#ffe4ab', '#3bd2c6'], { angle: 8, scale: 2.36, phase: .27 }],
    ['punktmatrix', 'Punktmatrix', 'keramik', 'gloss', 'dots', ['#49174b', '#ab35c9', '#fff49d', '#f168ae'], { angle: 22, scale: .69 }],
    ['farbbloecke-84', 'Farbblöcke 84', 'keramik', 'satin', 'panels', ['#3c4471', '#ed627e', '#fccd7e', '#74d6a7'], { angle: 24, scale: 3.19 }],
    ['rasterdruck', 'Rasterdruck', 'keramik', 'satin', 'spray', ['#3c223d', '#d9788e', '#fff0c4', '#991d55'], { angle: -14, scale: .74 }],
  ], [
    ['arcade-drift', 'Arcade Drift', 'panels', 'gloss', 'warp', ['#150f45', '#8a1ee4', '#ffa2e5', '#2fdfed'], { angle: 13, scale: 1.82 }],
    ['pixel-fieber', 'Pixelfieber', 'keramik', 'satin', 'blocks', ['#3e1b35', '#e22c68', '#ffe780', '#fe874a'], { angle: -4, scale: .62 }],
    ['mint-terminal', 'Mint Terminal', 'panels', 'neon', 'scan', ['#152a33', '#288574', '#dbffc5', '#62f8a1'], { angle: 0, scale: 1.37 }],
    ['sonnenuntergang-88', 'Sonnenuntergang 88', 'harz', 'gloss', 'rings', ['#391843', '#ec2d78', '#ffcd77', '#8b55f2'], { angle: -5, count: 8, scale: 2.26 }],
    ['tokyo-signale', 'Tokio-Signale', 'carbon', 'neon', 'circuits', ['#27112f', '#a12f9f', '#f8ccf9', '#fa408c'], { angle: 19, scale: .91 }],
  ]],
  ['natur', 'Camo & Organik', [
    ['moosstein', 'Moosstein', 'harz', 'satin', 'camo', ['#193024', '#4a7942', '#cced67', '#93ae56'], { angle: 13, scale: 1.4 }],
    ['sandrippel', 'Sandrippel', 'keramik', 'satin', 'contours', ['#633c2f', '#c99051', '#ffde9d', '#d86a45'], { angle: 26, scale: 1.81 }],
    ['tiefsee', 'Tiefsee', 'harz', 'gloss', 'marbling', ['#092b3d', '#11678c', '#9cfff1', '#1bd7cc'], { angle: -31, scale: .83 }],
    ['birkenrinde', 'Birkenrinde', 'keramik', 'satin', 'bark', ['#465049', '#dde0ca', '#fff7db', '#89927b'], { angle: -4, scale: .88 }],
    ['schieferbruch', 'Schieferbruch', 'glas', 'polished', 'chips', ['#1a2933', '#3c5666', '#c2d7de', '#4f7c88'], { angle: 32, scale: 1.71 }],
  ], [
    ['moorschimmer', 'Moorschimmer', 'harz', 'gloss', 'marbling', ['#173328', '#417a57', '#f1ffae', '#6ddb98'], { angle: 20, scale: 1.65 }],
    ['gezeiten', 'Gezeiten', 'glas', 'gloss', 'warp', ['#123954', '#2289bb', '#d7fbff', '#84f4dd'], { angle: -20, scale: 1.35 }],
    ['salzwueste', 'Salzwüste', 'keramik', 'satin', 'camo', ['#6e463a', '#c69a67', '#fff5da', '#a06045'], { angle: -14, scale: .95 }],
    ['violettwald', 'Violettwald', 'carbon', 'gloss', 'camo', ['#1b1a3e', '#713d9e', '#dc87ff', '#297ca8'], { angle: 14, scale: 1.66 }],
    ['dschungelglas', 'Dschungelglas', 'glas', 'polished', 'hexagons', ['#0e3029', '#087a4e', '#bee981', '#31c283'], { angle: 32, scale: .96 }],
  ]],
  ['weltraum', 'Orbit & Kosmos', [
    ['sternfeld', 'Sternfeld', 'carbon', 'gloss', 'stars', ['#10162f', '#27239e', '#e7e5ff', '#4a56dd'], { angle: 1, scale: 1.2 }],
    ['mondkrater', 'Mondkrater', 'keramik', 'satin', 'craters', ['#353b52', '#737f93', '#e6edff', '#4f526c'], { angle: 0, scale: 1.16 }],
    ['orbit', 'Orbit', 'titan', 'polished', 'rings', ['#1a193b', '#594adb', '#e3e7ff', '#ff52a6'], { angle: -27, count: 7, scale: 2.2 }],
    ['dunkler-nebel', 'Dunkler Nebel', 'harz', 'gloss', 'nebula', ['#110d2d', '#672b9a', '#dda4ff', '#2876ab'], { angle: 19, scale: .94 }],
    ['kometenschweif', 'Kometenschweif', 'glas', 'neon', 'comets', ['#1a193a', '#ad32d9', '#fdebff', '#e456c4'], { angle: -23, scale: 1.24 }],
  ], [
    ['nebula-jet', 'Nebula Jet', 'harz', 'gloss', 'nebula', ['#160f33', '#b625ce', '#ffe0fa', '#0ecbec'], { angle: -24, scale: 1.48 }],
    ['ionensturm', 'Ionensturm', 'glas', 'neon', 'shock', ['#141847', '#4940d1', '#f2ceff', '#a058ff'], { angle: 16, scale: .9 }],
    ['roter-planet', 'Roter Planet', 'keramik', 'gloss', 'rings', ['#3d1836', '#a92e46', '#ffc9ac', '#e4685a'], { angle: 29, count: 5, scale: 2.36 }],
    ['schattenbahn', 'Schattenbahn', 'carbon', 'neon', 'livery', ['#111629', '#315a94', '#f9ccf5', '#af56f5'], { angle: -12, scale: 1.3, phase: -.32 }],
    ['solarwind', 'Solarwind', 'titan', 'polished', 'comets', ['#3a1430', '#b83b62', '#fff1a6', '#ffb240'], { angle: -18, scale: 1.88 }],
  ]],
  ['kunst', 'Street & Studio', [
    ['tintenwirbel', 'Tintenwirbel', 'harz', 'gloss', 'marbling', ['#1e1746', '#5936a6', '#bffcf6', '#8b5fff'], { angle: -31, scale: 1.63 }],
    ['terrazzo', 'Terrazzo', 'keramik', 'satin', 'chips', ['#8b7f78', '#d96c7e', '#fff1c6', '#489492'], { angle: 21, scale: 1.03 }],
    ['kreidestrich', 'Kreidestrich', 'keramik', 'satin', 'hatch', ['#333a48', '#84919f', '#fffded', '#6ac6c3'], { angle: 34, scale: .84 }],
    ['pinselwelle', 'Pinselwelle', 'harz', 'gloss', 'brushstrokes', ['#2d1c4a', '#ae358a', '#f3b995', '#d95bbd'], { angle: -8, scale: 1.66 }],
    ['risslack', 'Risslack', 'keramik', 'gloss', 'cracks', ['#233641', '#2c848c', '#f0ffe9', '#b9e189'], { angle: 19, scale: 1.78 }],
  ], [
    ['acid-ink', 'Acid Ink', 'harz', 'gloss', 'marbling', ['#24153c', '#691ea8', '#f8ffc2', '#bbf134'], { angle: 13, scale: 1.33 }],
    ['graffiti-jet', 'Graffiti Jet', 'keramik', 'gloss', 'spray', ['#261546', '#ba278b', '#fff3ac', '#29e6ca'], { angle: -16, scale: 1.47 }],
    ['lackwelle', 'Lackwelle', 'harz', 'gloss', 'warp', ['#47244f', '#d6395a', '#ffb9a1', '#665aff'], { angle: -25, scale: 2.02 }],
    ['papierfalter', 'Papierfalter', 'keramik', 'satin', 'facets', ['#66627c', '#bb87fc', '#ffe8cc', '#ec9dab'], { angle: 19, scale: 2.48 }],
    ['mint-splatter', 'Mint Splatter', 'keramik', 'satin', 'spray', ['#15383e', '#269d91', '#d7fee4', '#62f1b3'], { angle: 12, scale: .93 }],
  ]],
];

function skinEntry([id, name, material, finish, pattern, [base, color, highlight, accent], options], expanded) {
  return { id, name, material, finish, pattern, base, color, highlight, accent, expanded, ...options };
}

export const SKIN_GROUPS = collections.map(([id, name, existing, added]) => ({
  id,
  name,
  skins: [...added.map(skin => skinEntry(skin, true)), ...existing.map(skin => skinEntry(skin, false))]
    .map(skin => id === 'eupdate' ? { ...skin, brand: true } : skin),
}));

const byId = new Map(SKIN_GROUPS.flatMap(({ skins }) => skins.map(skin => [skin.id, skin])));

export function skinDefinition(id) {
  return byId.get(id);
}

export function weaponSkin(loadout, slot) {
  return skinDefinition(loadout?.weaponSkins?.[slot])?.id || '';
}

export function usesExpandedSkins(weaponSkins) {
  return Object.values(weaponSkins || {}).some(id => skinDefinition(id)?.expanded);
}

export function usesStudioSkins(weaponSkins) {
  return Object.values(weaponSkins || {}).some(id => skinDefinition(id)?.studio);
}
