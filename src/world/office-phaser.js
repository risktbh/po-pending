// Phaser 3.90 production entry. Keep the registered factories in sync with engine.ts.
import Game from "phaser/src/core/Game";
import Scene from "phaser/src/scene/Scene";
import constants from "phaser/src/const";
import Scale from "phaser/src/scale/const/SCALE_MODE_CONST";
import Clamp from "phaser/src/math/Clamp";
import "phaser/src/events/EventEmitter";
import "phaser/src/cameras/2d/CameraManager";
import "phaser/src/scene/ScenePlugin";
import "phaser/src/gameobjects/GameObjectCreator";
import "phaser/src/gameobjects/DisplayList";
import "phaser/src/gameobjects/UpdateList";
import "phaser/src/input/InputPlugin";
import "phaser/src/input/keyboard/KeyboardPlugin";
import "phaser/src/time/Clock";
import "phaser/src/gameobjects/graphics/GraphicsFactory";
import "phaser/src/gameobjects/image/ImageFactory";
import "phaser/src/gameobjects/text/TextFactory";
import "phaser/src/gameobjects/shape/rectangle/RectangleFactory";
import "phaser/src/gameobjects/shape/triangle/TriangleFactory";

export default { Game, Scene, AUTO: constants.AUTO, Scale, Math: { Clamp } };
