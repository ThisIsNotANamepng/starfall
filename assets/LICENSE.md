# Third-party assets

## uen-soldier.glb, uen-skin-light.webp (UEN human figures, replaced the earlier Quaternius "SWAT" low-poly glb on 2026-11-18)

- What: derived from two Quaternius packs, both **CC0 1.0 Universal** (https://creativecommons.org/publicdomain/zero/1.0/; no attribution required, credited anyway):
  - "Universal Base Characters [Standard]" (https://quaternius.itch.io/universal-base-characters, licence line "Creative Commons Zero v1.0 Universal"; pack README `License_Standard.txt`: "CC0 1.0 Universal"; https://quaternius.com/packs/universalbasecharacters.html says "CC0 License"). Used: `Superhero_Male_FullBody.gltf` (body, eyes, eyebrows, 65-bone rig, 2K textures) and the rigged-to-head hairstyles `Hair_Buzzed`, `Hair_SimpleParted`, `Hair_Beard`.
  - "Universal Animation Library [Standard]" (https://quaternius.itch.io/universal-animation-library, "Creative Commons Zero v1.0 Universal"; its `License.txt`: CC0 1.0). Used: 16 of its clips (Idle_Loop, Idle_Talking_Loop, Pistol_*, Walk_Loop, Jog_Fwd_Loop, Sprint_Loop, Crouch_*, Hit_*, Death01) from `Unreal-Godot/UAL1_Standard.glb`; same skeleton as the characters.
- Downloaded 2026-11-18 from the itch.io free-download links. Source zips (not in the repo): `Universal Base Characters[Standard].zip` sha256 fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40 (128,968,391 bytes); `Universal Animation Library[Standard].zip` sha256 cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724 (15,904,933 bytes).
- Modified (offline, with @gltf-transform + meshoptimizer; not part of the repo): body, eyes, brows, 3 hair meshes and the 16 clips merged into one glb on the character skeleton; textures resized to 1024 px WebP (q88); animation keys resampled; two extra index-only LODs of the body (36 % and 12 % of the triangles). `uen-skin-light.webp` = `T_Superhero_Male_Ligh.png` (the light skin variant of the body colour map) at 1024 px WebP.
- `assets/uen-soldier.glb` sha256 c8e62057ae793bb7401c0b84cc6df7cdb71715742e57c043e404318858c412b8 (5,929,536 bytes)
- `assets/uen-skin-light.webp` sha256 3fd5d41a3a2fe8933f31bc1a6f3966fac9f744de12c0d815c98b8c954a83e57e (27,436 bytes)
- Use in the game: `src/fps-humans.js` only. The uniform, vest, boots, gloves, cap/helmet, insignia and sidearm are generated procedurally at load time; the game falls back to the procedural figures if either file fails to load.
- Not used: Mixamo / other non-CC0 mocap (licence is not CC0), MakeHuman/MPFB (would need Blender to export; Quaternius gave the same CC0 clarity without it).

## assets/materials/ (photo-scanned PBR surfaces)

- Source: ambientCG (https://ambientcg.com), author Lennart Demes / ambientCG contributors. Downloaded 2026-11-17 as `<ID>_1K-JPG.zip` from https://ambientcg.com/get?file=<ID>_1K-JPG.zip.
- License: CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/); ambientCG states all assets are CC0 (https://docs.ambientcg.com/license/). No attribution required; credited here anyway.
- Only the image maps were kept (Color -> color.jpg, NormalGL -> normal.jpg (OpenGL convention), Roughness -> rough.jpg, AmbientOcclusion -> ao.jpg, Displacement -> disp.jpg; the Metalness maps were dropped 2026-11-17 because the game never uses them). Each was re-encoded with Pillow (JPEG q85; single-channel maps saved greyscale); resolution unchanged (1024x1024). The SHA-256 below is of the file as committed here.
- Use in the game: `src/fps-materials.js` (`MATERIALS`, `THEME_MATS`), loaded per mission by the FPS world builder.

### Carpet012  (https://ambientcg.com/a/Carpet012, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/carpet012/ao.jpg` 211b01c8213e2f4e4fece50e37397ea7ee6a20492be968825bb932b6b4a819d1 (388744 bytes)
- `assets/materials/carpet012/color.jpg` 492860bf932f6902b20470d79929467da701a6c7d38c065cc4d8ed0d6bc5bf74 (454120 bytes)
- `assets/materials/carpet012/disp.jpg` 67734e412ae8f0532931fbd972095587bb4812972b6551fee8c47b691d798ee1 (343849 bytes)
- `assets/materials/carpet012/normal.jpg` 9a642a6eab19c2172a9aa298226daf33b4d72f559f64f8fc4fd1c9c2291bb145 (1039763 bytes)
- `assets/materials/carpet012/rough.jpg` 84a5f85883e2da3b12a0a2c252a859b2d1c25b7f129ec89353c84558b88fa819 (181457 bytes)

### Concrete031  (https://ambientcg.com/a/Concrete031, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/concrete031/ao.jpg` 652a8b41139e6d73a6e01097aef63529aeaa024248ea6e1700e1ce9516187247 (215263 bytes)
- `assets/materials/concrete031/color.jpg` 110ce9289b2f261ae729a350c055895ec27ec8cc342d465d4583d92e0c6c2f00 (129769 bytes)
- `assets/materials/concrete031/disp.jpg` 0e8d735c9a04f3ae7134441c4ea9d92c1d28e5525e48be74447ea2a02f4de875 (125459 bytes)
- `assets/materials/concrete031/normal.jpg` cfb076a8a6a59328e85c900662972d0ad96470eae72b886d7eb07f5d594cd34a (304377 bytes)
- `assets/materials/concrete031/rough.jpg` b2a710ff1b44bc7dfe87fe7c8452e6f750c526a25d9b34d397fa96a27a05ad21 (221282 bytes)

### Concrete036  (https://ambientcg.com/a/Concrete036, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/concrete036/color.jpg` 6d13edd018f21fd001959b950f23ee0b03e0368b7dc72acdd241baf5333771d7 (217620 bytes)
- `assets/materials/concrete036/disp.jpg` dbb22c49404c7cd015fe71fc88f0f616270196613cacc02fa3067d1bb4469d62 (182769 bytes)
- `assets/materials/concrete036/normal.jpg` 79781354c52d7988a68f1849eebb249cef9f8acbe18fa270a63b2b26438b6e9b (95435 bytes)
- `assets/materials/concrete036/rough.jpg` 1a820981c8b796a4bc0d0921bdb64739d36c591c263c64e67113306193607743 (165101 bytes)

### Concrete042A  (https://ambientcg.com/a/Concrete042A, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/concrete042a/ao.jpg` 2313e8c46911ddff748d8ff4f82a4f9c7de77c82a60c08857255a516d2660730 (111047 bytes)
- `assets/materials/concrete042a/color.jpg` e9be12df7df12fd5ea5a8582c03431099c6f12d1db6d6d08d8727684bda877d9 (124936 bytes)
- `assets/materials/concrete042a/disp.jpg` fcba7407b06652c1389c0f6fe5bc9a6c1f4dca92191fc8855dffd00df328bcdd (74835 bytes)
- `assets/materials/concrete042a/normal.jpg` 493e5f7c6fd619d0e81529008a122a00b2262407a3d5fb8e61d7cd82f174cc69 (210799 bytes)
- `assets/materials/concrete042a/rough.jpg` 760c2fada438f209b67e517b152ae2bce536bc30d808a3893c2fd45018701bd6 (236783 bytes)

### Concrete047A  (https://ambientcg.com/a/Concrete047A, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/concrete047a/ao.jpg` 6d1dbe63de7bf220b0193f8934f909b17d8fb907ca3902578bb34f800fd60708 (255686 bytes)
- `assets/materials/concrete047a/color.jpg` 90984ecfe100c28053cd77c1ef4e24aa947faedb08fb015502b692f6f7b65043 (327827 bytes)
- `assets/materials/concrete047a/disp.jpg` c0d6bdcc876b2a786187381e83920197baeea11389a14ac13ed890c7095dea0f (87237 bytes)
- `assets/materials/concrete047a/normal.jpg` 61b79a41ffb3cf681d066cbcacfac447977810e33867055db6363ac20c17c41b (296246 bytes)
- `assets/materials/concrete047a/rough.jpg` 7fce1fd8591068f1bd273d84235c3249f01ee69f0c91434574ea0ddd678455ae (246640 bytes)

### Concrete048  (https://ambientcg.com/a/Concrete048, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/concrete048/ao.jpg` c8ac5ea13f85185e8dedf46275f258ef80a2c27458c473ef3d5cca5e4a072a5e (202247 bytes)
- `assets/materials/concrete048/color.jpg` d4dd917c6a0c5bc161972a7bfc05a6f0ce67f0d76b7157fcc40660ef8d52bd7e (182048 bytes)
- `assets/materials/concrete048/disp.jpg` 58fa13462b18a126d092b2daa3e63f1a1e827d1e548d72b998d9fc4f1fe52aca (117062 bytes)
- `assets/materials/concrete048/normal.jpg` 8384d68804e6a751bcbd83532adee29cf797fa49434163d02f2e6a57b5148398 (214025 bytes)
- `assets/materials/concrete048/rough.jpg` daeeb03f2878cf6099f16f4d0f361264888df4b9c839c89b8e579a1ad13497a2 (243886 bytes)

### DiamondPlate008C  (https://ambientcg.com/a/DiamondPlate008C, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/diamondplate008c/ao.jpg` 0d5071eb154625d9d94b61a4a425e438e9192176177e2969e25e69298e055138 (216345 bytes)
- `assets/materials/diamondplate008c/color.jpg` bcdd49dd58b66bc0265dcf9d18ca2ea11836f70e487fbaed27bd3fd73ce7c7fa (147905 bytes)
- `assets/materials/diamondplate008c/disp.jpg` 78b1992fe77513ee85d71f3a0f513cbbfe6aef5256a5823518ee6a4f9f361117 (183324 bytes)
- `assets/materials/diamondplate008c/normal.jpg` 2b2070cf95c5c6a7c44f2f8e5aa244b45f866e7756deb202462dbea91e839ad8 (271736 bytes)
- `assets/materials/diamondplate008c/rough.jpg` 9058706d1871b38f1ece8905977e363e8dc6abbd7f1d51cdf6d1499cbf62f9ec (194838 bytes)

### Ground080  (https://ambientcg.com/a/Ground080, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/ground080/ao.jpg` ffc2852f1852e34b80a266aef22cf12fea770854a1b424232617a8759db22fc5 (143157 bytes)
- `assets/materials/ground080/color.jpg` efd5ca5728e3c5ab5cb83993d6fc7ee0ccd4c7d31674dd0a08c81220d49aacc8 (143769 bytes)
- `assets/materials/ground080/disp.jpg` 090e5b040d6d22c10a687c4816ae885831595bede55577ad389d9c4040312caf (90077 bytes)
- `assets/materials/ground080/normal.jpg` da5722fa9fc80f9cdf6456a32772f843dc53e715c43b193c47e3b79e07af2c70 (260102 bytes)
- `assets/materials/ground080/rough.jpg` 43fad5937ed5d6cab7daa704a1b3fe577bef1ff03a9707c29a069bbdec13aa61 (104982 bytes)

### Ice001  (https://ambientcg.com/a/Ice001, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/ice001/color.jpg` f2b544b9fe995f94c4f1454cb2097b0dc0081f833192cc271cc20361fc71d94d (194042 bytes)
- `assets/materials/ice001/disp.jpg` 1b1a293ed4b0b7d2d3c23530e6b8ecab575eeb460ccdfe532fd16dc38974fd5e (158925 bytes)
- `assets/materials/ice001/normal.jpg` 679445c1c2ced176d61b5048066aa6c0ee177264bd8cba6fb7872f66204c32ba (123236 bytes)
- `assets/materials/ice001/rough.jpg` 953080f959957936d6a5f1d3de20395c56b86653e449034258b21b5a35351894 (123268 bytes)

### Metal027  (https://ambientcg.com/a/Metal027, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metal027/color.jpg` 71c2267124af1118b8cd57c282efcca431162af07445945afea499ef16be822c (117109 bytes)
- `assets/materials/metal027/disp.jpg` 2c4d226c7a07eb873164193076d74152adae5bbfc6fef55d9e72fe073ee18714 (410201 bytes)
- `assets/materials/metal027/normal.jpg` eed80e684923f369001db755ff29281e26c51b7a5b9e2b91787b09ed9fbe700f (100123 bytes)
- `assets/materials/metal027/rough.jpg` 90c85c38d27d0dc7bc19e74a7d25be4f3e52c1952a8e3a0dacaeff151fcdd2f2 (139038 bytes)

### Metal038  (https://ambientcg.com/a/Metal038, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metal038/color.jpg` 1150725de5f2d935e03700d03328b7f4b21dda5e30fcf897f16af392bc53d703 (66120 bytes)
- `assets/materials/metal038/disp.jpg` 7dd55814e37e215c0835336b0cdc083bacbc523b274d9fc5f44beb9170a1866b (91984 bytes)
- `assets/materials/metal038/normal.jpg` 2fdafb0cef7e1941b7934d611041bb542a3ced60e50725fa78db767fe30995ee (110839 bytes)
- `assets/materials/metal038/rough.jpg` 90519a333c4fb16723902c25217e18ce1e46de9f5aee126458552f9b011f6ead (70330 bytes)

### Metal041A  (https://ambientcg.com/a/Metal041A, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metal041a/color.jpg` 7e61da77b894733ab870dc2ed05a443fad00f8a83105f8a622e5cb43e8e1a9a6 (80251 bytes)
- `assets/materials/metal041a/disp.jpg` 5f1c1fa3b3ea048ea361eb413ebe3d7d757fa163d461787063e35882dc8f5afe (159444 bytes)
- `assets/materials/metal041a/normal.jpg` 9cfb446422f5f117150a25e1c288687dc07845a3f7aafd533fb6d00484aae2a7 (27366 bytes)
- `assets/materials/metal041a/rough.jpg` 8e247743cd136f263ab73e2ea0dff85188a6ef1cc5b8517eec0c0478b2d18b65 (69426 bytes)

### Metal055A  (https://ambientcg.com/a/Metal055A, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metal055a/color.jpg` 0c2421837ffef4b8b6eeec130c0df236de82254f6e4ab29c126301b534418c12 (106369 bytes)
- `assets/materials/metal055a/disp.jpg` 2f8b4b2820158b1fbef979f220b02de21109450547feada6f6c2708acb3fed80 (44313 bytes)
- `assets/materials/metal055a/normal.jpg` 6cf48fbba0bc74560334ac5869476640cc22e3ecd1f12901f19986f15b39ee5d (24604 bytes)
- `assets/materials/metal055a/rough.jpg` 9601faf90318c40651b9c6a7e5c3fcfbca9bebefe69c3dc5ac8e1ea26bdd7a7b (125126 bytes)

### Metal061B  (https://ambientcg.com/a/Metal061B, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metal061b/color.jpg` 8cac04e42cff85b3123dab7cb7e816874db6016ca869661c09bd1e1c861bb193 (101482 bytes)
- `assets/materials/metal061b/disp.jpg` e127f7b4e42d0e8b1940a0eb684485633c20a421fdde62c7db3cd0fdbc838f79 (59755 bytes)
- `assets/materials/metal061b/normal.jpg` b573f4c78d6b0983b034b55ed9ac6426b98ef3a308e71adbce35eb776df74d12 (28903 bytes)
- `assets/materials/metal061b/rough.jpg` bc583b1290fc1ae4ae9d9f2d5aa14ae254f7babf6a4458c3f05ea23f05e57c59 (44130 bytes)

### Metal063  (https://ambientcg.com/a/Metal063, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metal063/color.jpg` d346c7e3deda6a4f9b8ff03d6f14f362b9cada376995d2baa05603fd7a0a2f2e (196087 bytes)
- `assets/materials/metal063/disp.jpg` 8f9448fdbe838f6339dd26e55928b0da5d25ac14fade5ac71679baba17569d7c (307772 bytes)
- `assets/materials/metal063/normal.jpg` 0d7940f21b29b3badf811ade0b4d13ffdce6f69d8f9118ffb756551e1046cfb5 (13592 bytes)
- `assets/materials/metal063/rough.jpg` ded5a0b2cd3d2c5a80c1fdab361ef91bcab25e7031f7c94c925099b51baedb3d (272400 bytes)

### MetalPlates011  (https://ambientcg.com/a/MetalPlates011, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metalplates011/ao.jpg` 5b7cf0428fdf6c6f0a54031bcc522a97089812828ec473bfca8623e83078628e (44973 bytes)
- `assets/materials/metalplates011/color.jpg` c328519830c6239ae7149b170da914f646fb04559c9236d59dd810215ea2f0fa (159882 bytes)
- `assets/materials/metalplates011/disp.jpg` 2cb238fb8a39a822a2226e773f2774fdf52633061a84a638ad478684b8c706b2 (72267 bytes)
- `assets/materials/metalplates011/normal.jpg` 90bd34217f1b01d8ffdf523c343cb2be798f4f6e3a95ad4cf73a7233c6176c71 (176442 bytes)
- `assets/materials/metalplates011/rough.jpg` 25b788f9b31e0b96a3e40b3d9001d5bede3fe7b75f6bc19294ed99a70e2292a8 (222444 bytes)

### MetalPlates013  (https://ambientcg.com/a/MetalPlates013, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/metalplates013/ao.jpg` 937cbab210e9add78dafba034923503247e3710a378ed59b241354b811200dd4 (40694 bytes)
- `assets/materials/metalplates013/color.jpg` b47d5c7d39a4492ed7d4e0ff51d1b2a1dc4e702d54c338e2d43703544ce8ca10 (184950 bytes)
- `assets/materials/metalplates013/disp.jpg` 2650c75cb37121a173fdbc4847df58e82650854b88783b2ec7e52f45404bd9f7 (66517 bytes)
- `assets/materials/metalplates013/normal.jpg` 297b81bb0a09e5397e6aa6fcf9fd5fc5865f5a4e03497cd10389308c806df2e7 (154230 bytes)
- `assets/materials/metalplates013/rough.jpg` 636e9eb0b2d6af1505dced04980405df0a818ce4c4f69e4e63e7f98527a08e4b (231689 bytes)

### Plaster001  (https://ambientcg.com/a/Plaster001, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/plaster001/color.jpg` 319408461c3177cea78c55cccd991e1991d95dd3dbb61ef276554c493779d600 (124274 bytes)
- `assets/materials/plaster001/disp.jpg` 4524a1908259cc271c7fc5f07c0499e27f0d1989b02d531f40e19ea5f085fab3 (182258 bytes)
- `assets/materials/plaster001/normal.jpg` 8cf1181fa8d741abb6f1725ba6db556d194fd56c5f7739ab271eb15c8094f3d2 (500381 bytes)
- `assets/materials/plaster001/rough.jpg` 96ff75136cc804fcc7891b87b5de643c667cb6f2db05117115149c157d94673d (75589 bytes)

### Plaster003  (https://ambientcg.com/a/Plaster003, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/plaster003/color.jpg` dc1cfccbb9f2860a6f9d4b1ae6695e201eb8615e26c84277c0e4471263ca97f2 (362855 bytes)
- `assets/materials/plaster003/disp.jpg` 33f1e85f274f06e6a0f2a9e0a4d39172cad50e2887dbfbf5300d40a1ecac453b (193158 bytes)
- `assets/materials/plaster003/normal.jpg` 07d6b0c039194520418cbc022f721403598df01f229240b78f9d92a734fe1692 (545986 bytes)
- `assets/materials/plaster003/rough.jpg` 78f2b650d1d45df414565790b44214ac72881ff0f94f539de7f714c35bd44ae9 (47994 bytes)

### Plaster004  (https://ambientcg.com/a/Plaster004, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/plaster004/color.jpg` 198a0fd27cb61e746ce0cce8cf8a8748401f5366d1c8d04e9f41a40c322b6d93 (204463 bytes)
- `assets/materials/plaster004/disp.jpg` 17d5eaf58aea11d0b85cdcbe09f99e074865175578a99491c2d3fbed8019a033 (201579 bytes)
- `assets/materials/plaster004/normal.jpg` 05df1ee42c1063dd6ef0ba1e3f1e3c6d607beea07f99e7ba4ed46a1b61a7f56d (625688 bytes)
- `assets/materials/plaster004/rough.jpg` a6ed98c151a19df3daa11702908be15dab8a1525211bdddbbcc0a4a35c6c2957 (179209 bytes)

### Rock030  (https://ambientcg.com/a/Rock030, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/rock030/ao.jpg` b0fd1a396f07f0859e1bddeab4e995a65fa36d777fe844944dcc4719e1d2d109 (161125 bytes)
- `assets/materials/rock030/color.jpg` 6503fdd3475d4b3c326a7710ae0e7ca47a54c9fd744a07844b5c4baa8568a925 (331980 bytes)
- `assets/materials/rock030/disp.jpg` 4afb97cb157ed0827284b7c5be09ff74cd260bdf2683b2df8720159261afdca3 (86599 bytes)
- `assets/materials/rock030/normal.jpg` ba7ab88ca0b61cd723f90a37fd22e130712968d4770b7fc172bd97b461f171cf (900396 bytes)
- `assets/materials/rock030/rough.jpg` b71b7647887d989aae467c651874d19ced118948cc687d026d680e6a9be58daa (220242 bytes)

### Rock035  (https://ambientcg.com/a/Rock035, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/rock035/ao.jpg` 02555ae1214a5a640f8aadf90763aa2ff0b10c9732dd11748bfbea5ae8a95bc2 (159641 bytes)
- `assets/materials/rock035/color.jpg` 017902ba8bf0ab0ed89f174041d5e2280e3582e49edf3038d55723069a2bb3f3 (259558 bytes)
- `assets/materials/rock035/disp.jpg` 3b477bc14963475429fdc819cf7acdd042f25816f40c079b4c998dcbb3054971 (79760 bytes)
- `assets/materials/rock035/normal.jpg` 26a5f47cf856bede04dd193b40ea42a4bfe257dad6b81c02b4edae9c7daf7d43 (892928 bytes)
- `assets/materials/rock035/rough.jpg` 7416b16f888afcf34aea41e0dbfd1502c0c8d5c6203a58abdc41a70b2ac6cdad (219023 bytes)

### Snow013  (https://ambientcg.com/a/Snow013, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/snow013/ao.jpg` 7324c2b156fe08599abb6a951767707f20344193170b4fdb02755d30e356e858 (260014 bytes)
- `assets/materials/snow013/color.jpg` 9ca87ba13b8bfced43c4c7c638823c1c8d47082e2011797418f3c8de484aa795 (189008 bytes)
- `assets/materials/snow013/disp.jpg` c50c377d6fe99eaffd029536dcc550f6026d91e7a3ff75bb9d43508861cfbad5 (141118 bytes)
- `assets/materials/snow013/normal.jpg` 8a706bd78344d168ccfb3230776fc423726fe6ab83ade195eb017af42db610a4 (387591 bytes)
- `assets/materials/snow013/rough.jpg` 36523eb2c0af73388e0435a35d3c4ae5b9651b8c63ac0fb150ce0168325b6cae (199852 bytes)

### Wood049  (https://ambientcg.com/a/Wood049, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/wood049/color.jpg` 44b350d4389846324d0558db3bf77dcfcfecb5c71c57ae09d10facfa65c2f32a (160619 bytes)
- `assets/materials/wood049/disp.jpg` 15f408ccdd4096e2939bbb433c21ec1dd2d778adc04c2f7a66cffeb8334c2717 (199066 bytes)
- `assets/materials/wood049/normal.jpg` db6f0dd6a41b0588f6dd935137bb3afb7fdd96a2891c93f3a2cdbd03c913171a (284737 bytes)
- `assets/materials/wood049/rough.jpg` a81b9fc4c5bc1e977893e319f1719323bf3fb4256f5549bd1d933454ee4e77a4 (244289 bytes)

### Wood051  (https://ambientcg.com/a/Wood051, CC0 1.0, downloaded 2026-11-17)
- `assets/materials/wood051/color.jpg` 4cfd6e28459176dd23745f6ea06f8fa40b1457ea4e12e3e052ac6cd28fc705f6 (123702 bytes)
- `assets/materials/wood051/disp.jpg` 56fdc358bd8bba4e8724cf8fd9980d98d77a71d0948a38d60facec6929df65fa (197310 bytes)
- `assets/materials/wood051/normal.jpg` d95a88dac08b487dd5f015f31448851583b311716dd3e9e48a17c3a2d6349a97 (283679 bytes)
- `assets/materials/wood051/rough.jpg` 70c1a6253915f853d468e2912b9df8407c0b24fc441cbbedd569cafc43be21f6 (222387 bytes)

## assets/previews/ (skirmish arena previews)

- What: one still per skirmish arena (`<map id>.jpg`, 960x540), shown on the right of the Skirmish menu (`src/main.js` `skirmish()`).
- Source: rendered by this game itself (no third-party content): `test/chrome.sh pv-<id> "fps.html?shot&map=<id>&allies=0&enemies=1&idle&noauto&q=high&nohud&pose=<x>,<y>,<yaw>,-0.04" 14000 960,540`, poses chosen by the most open view of each arena's grid (deck 11,13,4.45; ring 17,15,4.45; yard 4,23,4.71; forge 5,39,4.97; frost 39,4,1.83; sanctum 39,50,1.05; the five round-2 arenas were re-rendered at q=medium, budget 100000-220000, with idle poses: crater 16,10,1.05,0; geneva 24,28,-1.57,-0.02; anchor 10,30,-1.45,0.12; copernicus 19,13,-2.3,-0.02; maw 26,27,-1.57,-0.02), then saved as JPEG q80 with Pillow. Re-render after an arena's look changes.
- License: same as the project (original work).
- SHA-256: deck 60b7d94c…f20a, forge f3a9ba21…f33d, frost 0d55a274…45c1, ring bcefb0a2…20f8, sanctum 81f80d6d…c544, yard c99c8d93…c704, crater 6ba9d7fe, geneva 95580b29, copernicus 99cc670a, anchor d9c0965c, maw 849dbdf1 (first 8 hex; full hashes: `sha256sum assets/previews/*.jpg`).

## assets/audio/ (recorded sound layers, CC0)

- What: 22 packed groups of short recordings (mono Ogg Vorbis q3, 44.1 kHz, ~410 KB in total) + `index.json` (group -> file + [start, duration] segments). Built by `python3 -I tools/audio-pack.py <downloads dir>` (peak-normalised, 40 ms fade-out, 100 ms gaps; cut points are in that script). Loaded lazily by `src/fps-audio.js`; if anything fails to load the game keeps its synthesised sounds (one console WARN).
- All sources were downloaded 2026-11-18 and are CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/); no attribution is required, credited here anyway. The licence was read on each source page (OpenGameArt shows the "CC0" licence field; Kenney ships `License.txt` = CC0 in the zip). Sources whose page and file disagreed were left out (e.g. OpenGameArt "Gunshot Sounds", https://opengameart.org/content/gunshot-sounds: page says CC0 but its zip carries a CC-BY 3.0 notice).
- Kenney "Impact Sounds" 1.0 (https://kenney.nl/assets/impact-sounds, zip sha-256 029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8): `footstep_concrete/snow/grass/carpet_000-002` -> `step_concrete/snow/sand/soft.ogg`; `impactPlate_light_000-002` -> `step_metal.ogg` (metal-deck footfall); `impactMetal_light` -> `imp_metal.ogg` (bullet impacts on metal); `impactGeneric_light` -> `imp_hard.ogg` (impacts on stone/concrete, casings on hard floors); `impactTin_medium` -> `casing.ogg`; `impactPunch_medium` -> `hurt.ogg`; `impactPlate_medium` -> `plate.ogg` (armour/shield hits); `impactMetal_heavy` -> `clang.ogg`; `impactGlass_heavy` -> `glass.ogg` (shield break).
- Kenney "Sci-Fi Sounds" 1.0 (https://kenney.nl/assets/sci-fi-sounds): `explosionCrunch_000-002`, `lowFrequency_explosion_000-001` -> `boom.ogg` (with the Chunky Explosion below); `doorOpen/doorClose_000-002` -> `door.ogg`.
- OpenGameArt "Gunshots" by kurt (https://opengameart.org/content/gunshots, CC0, "None needed"): `22 Pistol.wav` -> `pistol.ogg`, `22 Magnum.wav` -> `magnum.ogg`, `Black Powder.wav` -> `powder.ogg`, `Unkown.wav` -> `big.ogg` (3 shots cut from each).
- OpenGameArt "Gun reload sounds" by SpringySpringo (https://opengameart.org/content/gun-reload-sounds, CC0): `assaultriflereload1.wav` + `gunreload1.wav` -> `reload.ogg`, `shotguncock.wav` -> `cock.ogg`.
- OpenGameArt "Chunky Explosion" by Joth (https://opengameart.org/content/chunky-explosion, CC0): first 3.2 s -> `boom.ogg`.
- OpenGameArt "Explosion somewhere far" by pauliuw (https://opengameart.org/content/explosion-somewhere-far, CC0) and "Muffled Distant Explosion" by NenadSimic (https://opengameart.org/content/muffled-distant-explosion, CC0) -> `far.ogg` (explosions heard from > 60 m).
- OpenGameArt "Insect or alien scream" and "...short" by qubodup (https://opengameart.org/content/insect-or-alien-scream, https://opengameart.org/content/insect-or-alien-scream-short, CC0) -> `alien.ogg` (Vharek breacher/ravager layer, pitched down).
- Packed file sizes (bytes): alien 19853, big 32508, boom 64633, casing 6533, clang 6343, cock 8204, door 34654, far 46862, glass 9331, hurt 13539, imp_hard 5567, imp_metal 8325, magnum 19686, pistol 19468, plate 16774, powder 19526, reload 32491, step_concrete 6315, step_metal 15633, step_sand 11055, step_snow 9865, step_soft 7067; hashes: `sha256sum assets/audio/*`.

## assets/props/ (photo-scanned / modelled props, Poly Haven)

- Source: Poly Haven (https://polyhaven.com), downloaded 2026-11-18 through the public API (https://api.polyhaven.com/files/<id>) as the `1k` glTF set: `<name>_1k.gltf` + `.bin` + 1K JPG textures (diffuse, GL normal, ARM = ao/roughness/metal). Unmodified.
- License: CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/); Poly Haven states every asset is CC0 (https://polyhaven.com/license). No attribution is required; the authors are credited here anyway.
- Use in the game: `src/fps-props.js` (`loadScanProps`, `SCAN_DEFS`) loads them with GLTFLoader and places them through the prop kits (instanced, <= 60k triangles per level); if any file fails the procedural stand-ins stay (one `[fps] WARN scan props` line).

### Barrel_01  (https://polyhaven.com/a/Barrel_01, CC0 1.0, author Jorge Camacho)
- `assets/props/barrel_01/Barrel_01.bin` fe8369c1ac796059b62a091c0db7367dc420aa2cee212672e48f991f4208da98 (81756 bytes)
- `assets/props/barrel_01/Barrel_01_1k.gltf` e084945dedd6a3379c6f3e97842cac89df7169797707e123a5e5b42c135d6888 (2711 bytes)
- `assets/props/barrel_01/textures/Barrel_01_explosive_arm_1k.jpg` eab507df7719f0e7a3615bd22bb7bc0c09fed83bfc44e72a51451f8069c2d374 (243594 bytes)
- `assets/props/barrel_01/textures/Barrel_01_explosive_diff_1k.jpg` a7e5a7b03bbe0c9c56bf1ac09b24121a5d19148428e9e6eac326c803fc297098 (179308 bytes)
- `assets/props/barrel_01/textures/Barrel_01_explosive_nor_gl_1k.jpg` fa4750d64c6f568c8de3e36bc631348710329cf2d6d9c8c87bd2e47a96bc4fcb (185578 bytes)
- total 692947 bytes

### Barrel 03  (https://polyhaven.com/a/barrel_03, CC0 1.0, author Serhii Khromov)
- `assets/props/barrel_03/barrel_03.bin` 10f3202e9ac9acf8dd896f1562c64db58311ffef89efb402d8433e03ad486427 (44872 bytes)
- `assets/props/barrel_03/barrel_03_1k.gltf` 80e2faf48b7423bb522b573e459d99c5656a16763285ec8268e957fc7d41f9b8 (2638 bytes)
- `assets/props/barrel_03/textures/barrel_03_arm_1k.jpg` 2cec2338b36d7322bef55e6a1d0884b223c5ed383cf986a58bfa461478c64c7e (249922 bytes)
- `assets/props/barrel_03/textures/barrel_03_diff_1k.jpg` 62feb27dfa9a0daf3f323fdc1ddc2d8e4a5996cf2c72fe50197b55c2b9cba7f3 (149997 bytes)
- `assets/props/barrel_03/textures/barrel_03_nor_gl_1k.jpg` ade97c52985047858a4f38226a9b8a888e3a766ba0434700b4618fb25424c4b6 (126707 bytes)
- total 574136 bytes

### Ammo Box  (https://polyhaven.com/a/ammo_box, CC0 1.0, author DanKit)
- `assets/props/ammo_box/ammo_box.bin` 7f7211c643fe5fc4e7ec033e644e4fdea18188e15bc55a27972b72e6ff7e1d03 (153588 bytes)
- `assets/props/ammo_box/ammo_box_1k.gltf` 05dd0a1f2a09d170c1274e7d28d001177920d5c325de6c7460f10d4f314b5638 (8802 bytes)
- `assets/props/ammo_box/textures/ammo_box_arm_1k.jpg` fc4ce56bc139d7482ea6e59e5410a19f58af07631d02840a6f0bbf08a1b33189 (583082 bytes)
- `assets/props/ammo_box/textures/ammo_box_diff_1k.jpg` 6a21a1ca96526f97bd05b52808986152d3266a056d1dbe90204bf191697f0f56 (461002 bytes)
- `assets/props/ammo_box/textures/ammo_box_nor_gl_1k.jpg` 5fc921d93f97646944b4bacae9e8eed1325091103766a8e6477c54bf199e5579 (266201 bytes)
- total 1472675 bytes

### Propane Tank  (https://polyhaven.com/a/propane_tank, CC0 1.0, author Slinc)
- `assets/props/propane_tank/propane_tank.bin` 1e139c9a5a04de7b44a665cb504670c2e899d1f8f62ad84a238165874d4eea6c (174180 bytes)
- `assets/props/propane_tank/propane_tank_1k.gltf` b62862832ab6bfb3262563749b9196cf6dd2b011ca86a7ccb1b35f007e5685b5 (2733 bytes)
- `assets/props/propane_tank/textures/propane_tank_arm_1k.jpg` c56b34618f8d3a2681f559e66bbd4616010ba092b8266ee4249940e1dfecf820 (675391 bytes)
- `assets/props/propane_tank/textures/propane_tank_diff_1k.jpg` 09ae9f12f41ed0c8c7fb8e22f16871727b9b6ed7e06cde98ec9b8052395f46a4 (702492 bytes)
- `assets/props/propane_tank/textures/propane_tank_nor_gl_1k.jpg` e17827f800150fb069dbe36ff4464eaf9f8c4d2d4608f1cc87a48dea0fe3d8f0 (659305 bytes)
- total 2214101 bytes

### Utility Box 01  (https://polyhaven.com/a/utility_box_01, CC0 1.0, author James Ray Cock)
- `assets/props/utility_box_01/utility_box_01.bin` e4249eb754d7802154eed36bb12070dc24c90fc331f355d60ef7570d61fc0f5c (142552 bytes)
- `assets/props/utility_box_01/utility_box_01_1k.gltf` 5b9f8c45f2640c9dd831dc3450529e45b24c987208ddcf73010fe717ce8c454e (2766 bytes)
- `assets/props/utility_box_01/textures/utility_box_01_arm_1k.jpg` e65428774e94b6a8aeb7a23802e0af8f1568952ea79e21a7a3475b957e34956b (716061 bytes)
- `assets/props/utility_box_01/textures/utility_box_01_diff_1k.jpg` 6a703a4cdf20c3fc3d0400fa815e5a1834836c96c207bdb57ba9e4a5db3a5532 (558681 bytes)
- `assets/props/utility_box_01/textures/utility_box_01_nor_gl_1k.jpg` 1c4e377906c13e864c9c7ffbd31a7d86075f28b948bf54872d6ad3ab38a08124 (557001 bytes)
- total 1977061 bytes

### Metal Toolbox  (https://polyhaven.com/a/metal_toolbox, CC0 1.0, author Mateusz Sadek)
- `assets/props/metal_toolbox/metal_toolbox.bin` fe5551028e5b398c78c86911abf549010f83831c30b01593ca3eb3d8ba7ceae7 (468892 bytes)
- `assets/props/metal_toolbox/metal_toolbox_1k.gltf` 9b8d240f1e41e83119771a063e4f4b4bb9ddfefd47f9f5baeda998107aa135c5 (10717 bytes)
- `assets/props/metal_toolbox/textures/metal_toolbox_arm_1k.jpg` 97676b2324b105b710904b20bfdeb32bfce3c6b4ccaaf215827b37961fc22763 (1033149 bytes)
- `assets/props/metal_toolbox/textures/metal_toolbox_diff_1k.jpg` 21e1d21880e49db3fde0457d53b78a70db61234a201da9f0181dd0880b110473 (661804 bytes)
- `assets/props/metal_toolbox/textures/metal_toolbox_nor_gl_1k.jpg` 7ba19a233bcfff9c3d95b62c3a992c8e19cb2d6355c98d6e12bdc756a8af44cf (572273 bytes)
- total 2746835 bytes

### Korean Fire Extinguisher 01  (https://polyhaven.com/a/korean_fire_extinguisher_01, CC0 1.0, author UM JOORIN)
- `assets/props/korean_fire_extinguisher_01/korean_fire_extinguisher_01.bin` a460dd65b63477bb641196d77393258af0c8a6e2a64728156cb45d92658c86bd (279480 bytes)
- `assets/props/korean_fire_extinguisher_01/korean_fire_extinguisher_01_1k.gltf` 565f9e41909165c2bead24b722746e29ba55e8eb5e541f61fe0d1ef7e66d2ecf (7450 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_body_arm_1k.jpg` 2c8fa0a85d5acc5f4e784ecefd8bfd16e1aafd112e553bfcece0c81c9b129eea (209865 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_body_diff_1k.jpg` 2d874513cfb6d7485b67e936ee32e7af14992da6a5eedf980dbdfc32a2119987 (127270 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_body_nor_gl_1k.jpg` b6ba7a7cafa04557c93dc63b44260b635863f0a95f8ba1445b75758dac3443d3 (95607 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_glass_arm_1k.jpg` 412712fddc3654d801949889f78c9ee92d8855624a1fe1057be29a38e766bda0 (61925 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_glass_diff_1k.jpg` ca7e49959126aa51e2d4ab440aeb9f7ff17a8a6d025b116f6327f2343ee041af (150097 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_glass_nor_gl_1k.jpg` 3b299c54cb9b6f72d4f79e6ecd2f8cfcc618292c87881de1d17892b5ca668896 (36344 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_paper_arm_1k.jpg` 542b45184bb0ea66cdd2f180792148c45d45862a12f1ac341f798e53029015b9 (221117 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_paper_diff_1k.jpg` 2d56948aa72a9bad6133db3e6b17fa0df1a56cdf25db4b7e21e6ceb21999a038 (161849 bytes)
- `assets/props/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_paper_nor_gl_1k.jpg` caaa26dd438e827e994c69605091d58ecc6a152813ece776cc561e0b24a8433a (267306 bytes)
- total 1618310 bytes


## assets/hdri/ (environment reflection / image-based light, planet-surface themes only)

All four are Poly Haven HDRIs, **CC0 1.0** (https://polyhaven.com/license), 1k Radiance `.hdr`, downloaded 2026-11-18 from `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/<id>_1k.hdr`. Used by `src/fps-hdri.js` through `makeEnv` (the visible sky stays procedural); the game runs without them (procedural probe).
- `assets/hdri/kessar.hdr` = Valley of Desolation (https://polyhaven.com/a/valley_of_desolation), 1481806 bytes; theme `kessar`.
- `assets/hdri/ice.hdr` = Snow Field (https://polyhaven.com/a/snow_field), 1364880 bytes; theme `ice`.
- `assets/hdri/earth.hdr` = Drakensberg Solitary Mountain, pure sky (https://polyhaven.com/a/drakensberg_solitary_mountain_puresky), 1081235 bytes; themes `earth`, `skyhook`.
- `assets/hdri/ashfall.hdr` = Rogland Sunset (https://polyhaven.com/a/rogland_sunset), 1487232 bytes; theme `ashfall`.
