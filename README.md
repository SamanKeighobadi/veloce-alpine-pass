# VELOCE  /  Alpine Pass

Race five AI drivers on three circuits, or chase your best lap in a solo time trial. Drift through the bends to recharge nitro for the straights.

![Six cars crossing the starting grid at Alpine Pass](docs/race.jpg)

## Play offline

Choose **Code → Download ZIP**, extract the archive and open **Veloce.html** in a browser with WebGL 2 and hardware acceleration. The game runs offline without a build step.

The [source directory](source/) includes the game logic, shaders, controls, interface and exported assets. [Veloce.blend](Veloce.blend) contains the editable Blender scene.

## Choose a circuit

Select a route at the top of the main menu with a click, a tap or the left and right arrow keys. The car preview and lap distance change with your selection. Choose **Start Race** to drive, or return to **Main menu** from the pause or results screen to change circuits.

| Circuit | Lap distance | Driving notes |
| --- | ---: | --- |
| Alpine Pass | 2.94 km | Follow the hillside through sweeping turns and elevation changes at sunset. |
| Red Canyon | 3.57 km | Save nitro for the long straights between sandstone arches. |
| Neon City | 2.59 km | Brake early for the tight bends on the neon-lit elevated loop. |

![A six-car race on Red Canyon](docs/red-canyon.jpg)
![Drifting in traffic on Neon City](docs/neon-city.jpg)

The browser remembers your last selection. Each circuit has its own race lap record, time trial record and ghost. Existing Alpine Pass times and ghosts still work.

## On the grid

Use the sliders button beside Start Race to set 1–5 laps, AI pace and race mode. Choose Time trial for a solo run. Both modes start from rest. Beat your best lap to update the ghost in this browser. Ghosts fade out when the two cars overlap. In offline mode, some browsers restrict saved data on local files.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W or ↑ | Right trigger |
| Brake | S or ↓ | Left trigger |
| Steer | A / D or ← / → | Left stick |
| Nitro | Hold Shift or N | Right bumper |
| Handbrake | Space | Bottom face button |
| Change view | C | Top face button |
| Recover on track | R | |
| Pause | P or Esc | |

Drive with a keyboard or gamepad. Use the mouse or touchscreen for menus. You can also change the camera from Pause. Gamepad support requires standard mapping and browser permission.

Hold Nitro for up to four seconds on a full tank. Nitro applies power by itself. You can boost mid-drift even if you hold the brake or handbrake while steering. Straightening the wheel with the brake held cuts boost and slows the car. The cyan bar recharges passively and faster while drifting on the asphalt.

To drift, steer and brake together or lift the throttle and get back on it within 1.2 seconds while steering. Enter above 18 km/h. On asphalt, brake and steer to hold your speed. Steer and apply throttle or nitro to accelerate through the drift. A sustained drift reaches about 52° at speed. Hold the handbrake to widen the angle. Straighten the wheel to ease out, or countersteer to catch the slide quickly.

For a tight donut, start near the center of the road below 34 km/h and hold throttle, handbrake and full left or right together. Release the handbrake to drive out.

A hard off-center impact or sustained full throttle with the wheel turned hard at high speed can spin the car. When **LIFT OFF** appears, ease off the throttle or unwind the steering. If the car starts to spin, briefly steer against the rotation and then release. Nitro cuts out during an uncontrolled spin.

Lift off or brake before a tight turn. The yellow cue warns when your approach speed exceeds the estimated braking limit. Steer through every bend yourself. Releasing the steering holds your current direction, so steer back to straighten out after a lane change. If you hit the barrier, steer away while accelerating or press R to recover. Grip decreases past the curbs. The racing model uses track coordinates, longitudinal acceleration, lateral grip limits, wheelspin animation and automatic gears. It does not simulate full vehicle suspension or free-roaming driving.

## Racing the field

Club, Sport and Pro change corner speed, acceleration and braking points. Each of the five drivers has an independent nitro tank, checks traffic before changing lines and looks for room to accelerate out of turns. Watch for blue exhaust flames during a burst.

## Blender

Open **Veloce.blend** in Blender 4.3 or newer. The editable scene includes the car and wheel meshes, three circuits, scenery, packed textures, distance models and effects cards. Alpine Pass is visible by default. In the Outliner, hide Alpine Pass and enable the viewport monitor for Red Canyon or Neon City to inspect that circuit. The final look is calculated by game.js in the browser, including the sky, reflective materials, atmosphere, camera-facing trees, lighting and contact shadows. The Blender viewport is for geometry and materials editing. The engine synthesizes audio in real time.

## Rebuild

The source folder contains the generative asset files, exported scene data and game code. Run commands inside that folder. Existing exports let you skip the Blender steps when editing gameplay.

1. Install Node.js, npm and Python 3. Run `npm ci`.
2. Optional asset regeneration requires Blender 4.3 with NumPy, SciPy and Pillow available to Blender Python, plus Liberation Sans under /usr/share/fonts/truetype/liberation. Run `blender -b -P atmosphere.py`, `blender -b -P skies.py` and `blender -b -P build.py` in order. This replaces the generated files in the source folder and ../Veloce.blend. The generator is authoritative for exports. Changes to Veloce.blend are separate from the generator.
3. Run `python3 package_game.py`. It builds ../Veloce.html with the exported data embedded. Open that file to play.

Third-party notices are in the licenses directory. The runtime uses Three.js and the interface uses Barlow, Barlow Condensed and Orbitron.
