// Source: lossless PNG sequences from capture-opening.js. Match the poster
// to frame zero, keep colors consistent and make the video streamable.
import {execFileSync} from 'node:child_process';
import {statSync} from 'node:fs';

for(const name of ['desktop','wide','laptop','compact']){
  const out='assets/opening/'+name;
  execFileSync(process.argv[2]||'ffmpeg',[
    '-v','error','-y','-f','image2pipe','-framerate','60','-c:v','png','-i','output/playwright/'+name+'.pngs',
    '-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','slow',
    '-vf','scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-movflags','+faststart',out+'.mp4',
    '-frames:v','1','-c:v','libwebp','-quality','86',out+'.webp'
  ],{stdio:'inherit'});
  console.log(name,statSync(out+'.mp4').size,'bytes');
}
