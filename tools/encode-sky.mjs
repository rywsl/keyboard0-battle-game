// Source: lossless PNG sequences from capture-opening.js. Match the poster
// to frame zero, keep colors consistent and make the video streamable.
import {execFileSync} from 'node:child_process';
import {statSync} from 'node:fs';

// Keep the original sky for future exports. Embed only the tiny fallback
// in the bundle so even a stalled texture request cannot block the launch.
for(const [name,quality,scale] of [['sky',93,[]],['sky-preview',82,['-vf','scale=240:160:flags=lanczos']]]){
  execFileSync(process.argv[2]||'ffmpeg',[
    '-v','error','-y','-i','assets/sky.png',...scale,'-c:v','libwebp','-compression_level','6',
    '-quality',String(quality),'assets/'+name+'.webp'
  ],{stdio:'inherit'});
}
for(const name of ['desktop','wide','laptop','compact']){
  const out='assets/opening/'+name;
  execFileSync(process.argv[2]||'ffmpeg',[
    '-v','error','-y','-f','image2pipe','-framerate','60','-c:v','png','-i','output/playwright/'+name+'.pngs',
    '-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','23','-preset','slow',
    '-vf','scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-movflags','+faststart',out+'.mp4',
    '-frames:v','1','-c:v','libwebp','-compression_level','6','-quality','80',out+'.webp'
  ],{stdio:'inherit'});
  console.log(name,statSync(out+'.mp4').size,'bytes');
}
