// Shared FFmpeg input mapping for new renders and lossless video remuxes.
export const soundtrack = [
  '-i','audio/water.wav','-i','audio/fire.wav','-i','audio/deep.wav',
  '-filter_complex','[1:a][2:a][3:a]amix=inputs=3:normalize=0[mix]',
  '-map','0:v:0','-map','[mix]','-c:a','aac','-b:a','256k'
]
