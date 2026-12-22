# Custom 3D Avatar Models

Place your custom 3D Donald Trump model here named:

```
trump.glb
```

Full path:
`public/models/trump.glb`

## Supported formats & features
- `.glb` / `.gltf` (binary GLB strongly recommended)
- `.vrm` files (renamed or uploaded via Settings drawer)
- Automatic lip-sync detection for:
  - **ARKit / Ready Player Me morph targets**: `jawOpen`, `mouthOpen`, `viseme_aa`, `viseme_O`, `mouthFunnel`, `mouthSmileLeft`, `mouthSmileRight`, `eyeBlinkLeft`, `eyeBlinkRight`, `browInnerUp`
  - **VRM / VRoid blendshapes**: `aa`, `oh`, `ou`, `ih`, `ee`, `blink`, `blinkLeft`, `blinkRight`
  - **Bone-based rigs**: `Jaw`, `Head`, `Neck`, `LeftArm`, `RightArm`, `Spine`
- If `trump.glb` is not present, the app automatically renders the built-in stylized 3D Donald Trump avatar with zero errors.
- You can also upload a `.glb` / `.vrm` file live directly from the **Settings → Avatar** tab inside the app without restarting.
