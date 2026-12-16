from pathlib import Path
import base64, json, re, subprocess, os
def data(path,mime):
 return 'data:'+mime+';base64,'+base64.b64encode(Path(path).read_bytes()).decode('ascii')
subprocess.run(['node_modules/.bin/esbuild'+('.cmd' if os.name=='nt' else ''),'game.js','--bundle','--minify','--outfile=compiled.js'],check=True)
script=Path('compiled.js').read_text(encoding='utf8')
css=re.sub(r'url\(([^)]*)\)',lambda m:'url('+data(m[1],'font/woff2')+')', Path('style.css').read_text(encoding='utf8'))
assets={'model':data('model.bin.gz','application/octet-stream')}
for name in 'evening.jpg canyon.jpg city.jpg grain.jpg fir.png sponsor.png badge.png plate.png number.png'.split():
 assets[name]=data(name,'image/jpeg' if name.endswith('.jpg') else 'image/png')
html=Path('page.html').read_text(encoding='utf8').replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>').replace('const files={}','const files='+json.dumps(assets)).replace('<script src="bundle.js"></script>','<script>'+script.replace('</script','<\\/script')+'</script>')
Path('../Veloce.html').write_text(html,encoding='utf8')
