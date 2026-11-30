# Practical 3D options for Pangea

Checked 30 November 2026. Research only: no installations, connections, uploads, generation jobs, purchases or credits used.

**Recommendation:** use Spline for the interactive website, with a properly approved character mesh created or refined before import. The most practical next experiment is one Ryan turnaround through Meshy or Tripo, inspect and refine the mesh in Blender, then import an optimized animated GLB into Spline. This is a proposed workflow, not a quality guarantee. The rejected Blender primitive blockout remains rejected; a renderer change cannot repair its proportions or face identity.

| Option | Best role in Pangea | Access verified here |
| --- | --- | --- |
| **Spline** | Interactive office scenes, camera movement, hover/click/scroll reactions and website embedding. | Official remote MCP exists for Codex/ChatGPT, but no Spline tools are connected in this session. Plugin-directory search returned no match; its results are not exhaustive. |
| **Blender + Cycles** | Detailed mesh, hair and clothing refinement; rigging; controlled lighting and high-quality still/animation rendering; optimized web exports. | Local Blender is installed. `/Applications/Blender.app` reports 2.93.5; the existing project render receipts separately confirm a working 4.5.17 LTS runtime used for the office and character preview. No app was launched in this research. |
| **Meshy / Tripo through Higgsfield** | Generate an initial textured 3D character from approved reference views, then rig or apply preset motion. | Connected tools and live read-only model catalog expose both providers. Actual entitlement, cost and resulting character quality are untested. |

## 1. Spline: recommended interactive scene layer

Spline imports GLB/glTF and FBX, including skeletal animation. Multiple animation clips can be imported for the same object and triggered through animation actions. This fits a single approved Ryan/Jenn model reused for idle, wave and pointing actions. [Official animation import](https://docs.spline.design/importing-content/import-animated-objects)

The official React package supports Next.js, object access, event listeners and triggering scene events from page controls. Use its native Spline scene/runtime for authored interactions. The documented Next entry is `@splinetool/react-spline/next`; the ordinary React entry is suitable for a client component. [Official React integration](https://github.com/splinetool/react-spline), [code exports](https://docs.spline.design/exporting-your-scene/web/exporting-as-code)

Spline now documents a remote MCP connection for Codex/ChatGPT at `https://mcp.spline.design/mcp`, authenticated with Spline OAuth; the desktop app is optional. This is a viable connection to add later, not an existing connection or tested capability in this chat. No Spline app was found at the standard `/Applications/Spline.app` path. [Official MCP setup](https://spline.design/mcp). More connectors may appear in the [plugin directory](https://chatgpt.com/plugins).

Constraints worth planning around:

- Keep the detailed authoring master outside the web scene. Optimize imported polygon counts, textures, lights and effects; lazy-load the scene and retain a static/reduced-motion fallback. Spline provides a performance panel and compression controls. [Optimization guide](https://docs.spline.design/exporting-your-scene/how-to-optimize-your-scene)
- Spline's **GLB export** does not preserve its events, interactivity, full lighting or post-processing. Its documented animation export is transform tracks; texture/material support is limited. This export limitation is distinct from its ability to **import** skeletal animation. [GLB export limits](https://docs.spline.design/exporting-your-scene/files/exporting-as-gtlf-glb)
- Ordinary React embedding and a fully offline export are different products. Spline currently lists its complete self-hosted bundle, including runtime/assets, as Enterprise. Do not promise a wholly independent deployment using the ordinary scene embed. [Self-hosted export](https://docs.spline.design/exporting-your-scene/web/exporting-as-self-hosted-project)

## 2. Blender + Cycles: controlled character finishing and rendering

Cycles is a production path-tracing renderer with physical materials, lighting, hair curves, subdivision and render passes. It can produce the polished stills and motion clips; the browser uses an optimized scene rather than running Cycles. [Official rendering capabilities](https://www.blender.org/features/rendering/)

If “splines” means curve-based modeling rather than the Spline product, Blender supports Bézier and NURBS curves. These suit controllable hair locks, trim and cables, with mesh sculpting for the face/body. [Curve modeling](https://docs.blender.org/manual/id/3.3/modeling/curves/introduction.html)

For web delivery, keep an editable master and export a separate GLB with mesh geometry, compatible PBR textures, skinning and animation. Curves must become meshes for glTF; arbitrary procedural shader graphs and every Blender property do not carry over. Therefore a Cycles beauty render and the live web version need separate visual checks. [Official glTF exporter](https://docs.blender.org/manual/en/4.1/addons/import_export/scene_gltf2.html), [animation support](https://docs.blender.org/manual/en/3.0/addons/import_export/scene_gltf2.html)

## 3. Meshy / Tripo: available mesh-generation starting point

Read-only Higgsfield catalog verification exposed:

- Meshy `image_to_3d` and `multi_image_to_3d`: one image or 1–4 views, GLB, textures/PBR, remeshing, topology controls, A/T pose, optional humanoid rigging and preset animation.
- Meshy `3d_rigging`: an existing public HTTPS GLB, optionally animated; the connector explicitly supports rigging a completed Tripo GLB.
- Tripo H3.1: single image or 2–4 ordered views, textured/PBR GLB. Tripo P2: single image, GLB/FBX and texture/topology controls.

Meshy's multi-view documentation expects views of the **same object**. Its rigging requires defined humanoid limbs, which makes the tiny chibi body and mitten hands a genuine test case. Preset body motion does not establish a facial animation rig. [Multi-image generation](https://docs.meshy.ai/en/api/multi-image-to-3d), [rigging requirements](https://docs.meshy.ai/en/api/rigging), [animation guide](https://docs.meshy.ai/en/webapp/guides/animate)

Tripo also documents ordered multi-view input, rigging and retargeting preset animation. [Multi-view generation](https://developers.tripo3d.ai/en/docs/generation-multiview-to-model/standard), [rigging](https://developers.tripo3d.ai/en/docs/animations-rig), [retargeting](https://developers.tripo3d.ai/en/docs/animations-retarget)

Our acceptance test should be one neutral Ryan mesh checked from front, three-quarter, side and back, then a short idle/wave. Preserve the approved head and expressions across poses. Inspect shoulders, hands and hair intersections before adding Jenn. Clothing must become separate editable pieces with reliable deformation; generation alone does not guarantee removable outfits, clean topology or exact facial identity. Only after that check should we invest in a larger action library and website integration.
