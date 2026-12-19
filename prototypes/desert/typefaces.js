// Only the comparison page loads all six web fonts at once.
const specimens = [
  ['Jura', 'Geometric', 'sans-serif', 'jura'],
  ['Space Grotesk', 'Minimal', 'sans-serif', 'space-grotesk'],
  ['Exo 2', 'Curved', 'sans-serif', 'exo-2'],
  ['Oxanium', 'Angular', 'sans-serif', 'oxanium'],
  ['Saira', 'Industrial', 'sans-serif', 'saira'],
  ['Newsreader', 'Literary', 'serif', 'newsreader'],
  ['Futura', 'Mac · Geometric', 'sans-serif'],
  ['Optima', 'Mac · Inscriptional', 'sans-serif'],
  ['Skia', 'Mac · Sculpted', 'sans-serif'],
];
const specimenFamily = ([name,, fallback]) => '"'+name+'", '+fallback;
for(const [name,,, file] of specimens){
  if(file) document.fonts.add(new FontFace(name,'url(type/'+file+'.woff2)',{weight:'400 600'}));
}
