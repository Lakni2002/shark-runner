
import Phaser from "phaser";
import { EventBus } from "./EventBus";
import { makeTextures } from "./textures";
import { RULES } from "../config/levels";
import { isSoundOn } from "./soundSettings";

export const WIDTH = 480;
export const HEIGHT = 720;

// ---- Movement and difficulty settings ----
const SPEED_STEP = 14; 
const MAX_SPEED = 520;
const SLOW_DOWN = 0.9; 
const SHARK_SPEED = 360; 
const SHARK_TOP = HEIGHT * 0.45; 
const SPAWN_EVERY = 850; 
const PIXELS_PER_METRE = 20;
const SAFE_TIME = 1500; 
const SEAWEED_EVERY_PX = 1600; 

// Sound effects 
const SOUNDS = {
  chomp: 0.5,
  boom: 0.7,
  chest: 0.6,
  correct: 0.6,
  wrong: 0.5,
  "level-complete": 0.7,
  "game-over": 0.6,
};
const OCEAN_VOLUME = 0.25; 

export class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }

  
  init(data) {
    this.level = data.level;
    
    this.startSpeed = this.level.startSpeed * (this.level.sea?.speedFactor ?? 1);
  }

  preload() {
    this.load.spritesheet("shark", "/assets/game/shark-sheet.png", { frameWidth: 160, frameHeight: 230 });
    this.load.spritesheet("fish", "/assets/game/fish-sheet.png", { frameWidth: 96, frameHeight: 96 });
    this.load.spritesheet("seaweed", "/assets/game/seaweed-sheet.png", { frameWidth: 130, frameHeight: 190 });
    Object.keys(SOUNDS).forEach((key) => this.load.audio(key, `/assets/sounds/${key}.wav`));
    this.load.audio("ocean-loop", "/assets/sounds/ocean-loop.wav");
  }

  create() {
    makeTextures(this, this.level.waterColor);

    // ---- Game state ----
    this.speed = this.startSpeed;
    this.score = 0;
    this.lives = RULES.lives;
    this.fishEaten = 0;
    this.fishSinceChest = 0;
    this.chestOnScreen = false;
    this.distancePx = 0;
    this.nextSpeedUpAt = RULES.speedUpEveryMetres;
    this.secondChanceUsed = false;
    this.safeUntil = 0;
    this.finished = false;

    // ---- Scrolling water ----
    this.water = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, `water-${this.level.waterColor.toString(16)}`);

    
    this.seaweed = this.add.group();
    this.addSeaweed(HEIGHT * 0.35); // just one patch at the start
    this.nextSeaweedAt = SEAWEED_EVERY_PX;

    // ---- Groups of things floating down ----
    this.fishGroup = this.physics.add.group();
    this.mineGroup = this.physics.add.group();
    this.chestGroup = this.physics.add.group();

    // ---- The shark (animated sprite sheet) ----
    if (!this.anims.exists("swim")) {
      this.anims.create({
        key: "swim",
        frames: this.anims.generateFrameNumbers("shark", { start: 0, end: 7 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!this.anims.exists("fish-swim")) {
      this.anims.create({ key: "fish-swim", frames: this.anims.generateFrameNumbers("fish", { start: 0, end: 7 }), frameRate: 10, repeat: -1 });
    }
    if (!this.anims.exists("seaweed-sway")) {
      this.anims.create({ key: "seaweed-sway", frames: this.anims.generateFrameNumbers("seaweed", { start: 0, end: 3 }), frameRate: 4, yoyo: true, repeat: -1 });
    }
    this.shark = this.physics.add.sprite(WIDTH / 2, HEIGHT - 110, "shark").setScale(0.5).setDepth(5);
    this.shark.play("swim");
    this.shark.body.setSize(70, 170); // hit box smaller than the picture (fins don't count)

    // ---- Collisions ----
    this.physics.add.overlap(this.shark, this.fishGroup, this.eatFish, null, this);
    this.physics.add.overlap(this.shark, this.mineGroup, this.hitMine, null, this);
    this.physics.add.overlap(this.shark, this.chestGroup, this.collectChest, null, this);

    
    this.time.addEvent({ delay: SPAWN_EVERY, loop: true, callback: this.spawnObject, callbackScope: this });

    // ---- Input ----
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys("W,A,S,D");
    this.dragTarget = null;
    this.input.on("pointerdown", (p) => (this.dragTarget = { x: p.x, y: p.y }));
    this.input.on("pointermove", (p) => { if (p.isDown) this.dragTarget = { x: p.x, y: p.y }; });
    this.input.on("pointerup", () => (this.dragTarget = null));

    // ---- Sound ----
    this.sound.mute = !isSoundOn();
    this.ocean = this.sound.add("ocean-loop", { loop: true, volume: OCEAN_VOLUME });
    this.ocean.play();
    this.events.once("shutdown", () => this.ocean.destroy()); // stop it when the level ends or restarts

   
    const listeners = {
      "puzzle-result": (result) => this.applyPuzzleResult(result),
      "pause-game": () => {
        this.scene.pause();
        this.ocean.pause();
      },
      "resume-game": () => {
        this.scene.resume();
        this.ocean.resume();
      },
      "restart-game": () => this.scene.restart({ level: this.level }),
      "sound-changed": (on) => (this.sound.mute = !on), // sound button pressed
    };
    Object.entries(listeners).forEach(([name, fn]) => EventBus.on(name, fn));
    const stopListening = () => Object.entries(listeners).forEach(([name, fn]) => EventBus.off(name, fn));
    this.events.once("shutdown", stopListening);
    this.events.once("destroy", stopListening);

    this.sendStats();
  }

  update(time, delta) {
    if (this.finished) return;
    const dt = delta / 1000;

    
    this.water.tilePositionY -= this.speed * dt;
    this.distancePx += this.speed * dt;
    this.moveSeaweed(this.speed * dt);
    const metres = this.distancePx / PIXELS_PER_METRE;

    
    if (metres >= this.nextSpeedUpAt) {
      this.nextSpeedUpAt += RULES.speedUpEveryMetres;
      this.setSpeed(this.speed + SPEED_STEP);
      this.popText(WIDTH / 2, 140, "Faster!", "#F5C451");
    }

    
    this.moveShark(dt);

    
    if (metres >= this.level.targetMetres) {
      this.finishLevel();
      return;
    }

    
    [this.fishGroup, this.mineGroup, this.chestGroup].forEach((group) =>
      group.getChildren().forEach((obj) => {
        if (obj.y > HEIGHT + 60) {
          if (group === this.chestGroup) this.chestOnScreen = false; // missed the chest
          obj.destroy();
        }
      })
    );

    
    if (time - (this.lastStatsAt || 0) > 100) {
      this.lastStatsAt = time;
      this.sendStats();
    }
  }

  moveShark(dt) {
    let vx = 0;
    let vy = 0;
    if (this.dragTarget) {
      vx = Phaser.Math.Clamp((this.dragTarget.x - this.shark.x) * 6, -SHARK_SPEED, SHARK_SPEED);
      vy = Phaser.Math.Clamp((this.dragTarget.y - this.shark.y) * 6, -SHARK_SPEED, SHARK_SPEED);
    } else {
      if (this.cursors.left.isDown || this.wasd.A.isDown) vx = -SHARK_SPEED;
      if (this.cursors.right.isDown || this.wasd.D.isDown) vx = SHARK_SPEED;
      if (this.cursors.up.isDown || this.wasd.W.isDown) vy = -SHARK_SPEED;
      if (this.cursors.down.isDown || this.wasd.S.isDown) vy = SHARK_SPEED;
    }
    this.shark.x = Phaser.Math.Clamp(this.shark.x + vx * dt, 36, WIDTH - 36);
    this.shark.y = Phaser.Math.Clamp(this.shark.y + vy * dt, SHARK_TOP, HEIGHT - 70);
    this.shark.angle = Phaser.Math.Linear(this.shark.angle, (vx / SHARK_SPEED) * 14, 0.2); // lean when turning
  }

  // ---- Spawning ----
  spawnObject() {
    if (this.finished) return;
    const x = Phaser.Math.Between(40, WIDTH - 40);
    const isMine = Math.random() < this.level.mineChance;

    if (isMine) {
      const mine = this.mineGroup.create(x, -40, "mine").setDepth(3);
      mine.body.setVelocityY(this.speed);
      mine.body.setCircle(16, 12, 12); 
      this.tweens.add({ targets: mine, angle: 360, duration: 6000, repeat: -1 }); 
    } else {
      const fish = this.fishGroup.create(x, -50, "fish").setScale(0.7).setDepth(3);
      fish.body.setVelocityY(this.speed);
      fish.body.setCircle(30, 18, 18); 
      fish.play({ key: "fish-swim", startFrame: Phaser.Math.Between(0, 7) }); 
      
      const drift = Phaser.Math.Between(12, 24) * (Math.random() < 0.5 ? -1 : 1);
      const toX = Phaser.Math.Clamp(x + drift, 40, WIDTH - 40);
      this.tweens.add({ targets: fish, x: toX, angle: drift > 0 ? 8 : -8, duration: Phaser.Math.Between(700, 1000), ease: "Sine.easeInOut", yoyo: true, repeat: -1 });
    }
  }

  spawnChest() {
    this.chestOnScreen = true;
    const chest = this.chestGroup.create(Phaser.Math.Between(60, WIDTH - 60), -40, "chest").setDepth(3);
    chest.body.setVelocityY(this.speed);
    this.tweens.add({ targets: chest, scale: { from: 1, to: 1.12 }, duration: 400, yoyo: true, repeat: -1 });
  }

  // ---- Seaweed ----
  addSeaweed(y) {
    const leftSide = this.seaweed.getLength() % 2 === 0; // left, right, left, right…
    const x = leftSide ? Phaser.Math.Between(55, 110) : Phaser.Math.Between(WIDTH - 110, WIDTH - 55); // near the sides only
    const patch = this.add.sprite(x, y, "seaweed").setDepth(1).setAlpha(0.9).setScale(Phaser.Math.FloatBetween(0.8, 1.05));
    patch.setFlipX(Math.random() < 0.5);
    patch.play({ key: "seaweed-sway", startFrame: Phaser.Math.Between(0, 3) });
    this.seaweed.add(patch);
  }

  moveSeaweed(pixels) {
    this.seaweed.getChildren().forEach((patch) => {
      patch.y += pixels;
      if (patch.y > HEIGHT + 120) patch.destroy();
    });
    this.nextSeaweedAt -= pixels;
    if (this.nextSeaweedAt <= 0) {
      this.addSeaweed(-110);
      this.nextSeaweedAt = SEAWEED_EVERY_PX + Phaser.Math.Between(-300, 500); // not at a fixed rhythm
    }
  }

  // ---- Collisions ----
  eatFish(shark, fish) {
    fish.destroy();
    this.score += RULES.fishPoints;
    this.fishEaten += 1;
    this.fishSinceChest += 1;
    this.popText(fish.x, fish.y, `+${RULES.fishPoints}`, "#3FD0C9");
    this.playSound("chomp");

    // After every 5 fish → a treasure chest
    if (this.fishSinceChest >= RULES.fishPerChest && !this.chestOnScreen) {
      this.fishSinceChest = 0;
      this.spawnChest();
    }
    this.sendStats();
  }

  collectChest(shark, chest) {
    chest.destroy();
    this.chestOnScreen = false;
    this.playSound("chest");
    this.scene.pause(); // freeze the game while the puzzle is open
    EventBus.emit("chest-collected"); // React opens the Treasure Puzzle
  }

  hitMine(shark, mine) {
    if (this.time.now < this.safeUntil) return; 
    mine.destroy();
    this.lives -= 1;
    this.cameras.main.shake(250, 0.01);
    this.playSound("boom");
    this.sendStats();

    if (this.lives > 0) {
      this.makeSafe(SAFE_TIME);
      return;
    }

    
    if (!this.secondChanceUsed) {
      this.scene.pause();
      EventBus.emit("out-of-lives"); // React opens the Second Chance puzzle
    } else {
      this.gameOver();
    }
  }

  
  applyPuzzleResult({ mode, correct }) {
    this.playSound(correct ? "correct" : "wrong");
    if (mode === "treasure") {
      if (correct) {
        this.score += RULES.chestPoints;
        this.setSpeed(Math.max(this.startSpeed, this.speed * SLOW_DOWN));
        this.popText(this.shark.x, this.shark.y - 60, `+${RULES.chestPoints}`, "#F5C451");
      }
      this.sendStats();
      this.scene.resume();
    }

    if (mode === "second-chance") {
      this.secondChanceUsed = true;
      if (correct) {
        this.lives = 1;
        this.mineGroup.getChildren().forEach((m) => { 
          if (Phaser.Math.Distance.Between(m.x, m.y, this.shark.x, this.shark.y) < 160) m.destroy();
        });
        this.makeSafe(2000);
        this.sendStats();
        this.scene.resume();
      } else {
        this.scene.resume();
        this.gameOver();
      }
    }
  }

  
  playSound(key) {
    this.sound.play(key, { volume: SOUNDS[key] });
  }

  makeSafe(ms) {
    this.safeUntil = this.time.now + ms;
    this.tweens.add({ targets: this.shark, alpha: 0.3, duration: 120, yoyo: true, repeat: Math.floor(ms / 240) - 1, onComplete: () => this.shark.setAlpha(1) });
  }

  setSpeed(newSpeed) {
    this.speed = Math.min(newSpeed, MAX_SPEED);
    [this.fishGroup, this.mineGroup, this.chestGroup].forEach((group) =>
      group.getChildren().forEach((obj) => obj.body.setVelocityY(this.speed))
    );
    this.shark.anims.timeScale = this.speed / this.startSpeed; 
  }

  stopEverything() {
    this.finished = true;
    this.physics.pause();
    this.time.removeAllEvents();
    this.shark.anims.pause();
    this.ocean.stop();
  }

  finishLevel() {
    this.stopEverything();
    this.sendStats();
    this.playSound("level-complete");
    EventBus.emit("level-complete", { ...this.getStats(), stars: Math.max(1, this.lives) });
  }

  gameOver() {
    this.stopEverything();
    this.shark.setTint(0xff6a4d);
    this.sendStats();
    this.playSound("game-over");
    this.time.delayedCall(400, () => EventBus.emit("game-over", this.getStats()));
  }

  popText(x, y, words, color) {
    const t = this.add
      .text(x, y, words, { fontFamily: "Lilita One, Arial Black, sans-serif", fontSize: "26px", color, stroke: "#1b2b4a", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(10);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  getStats() {
    return {
      score: this.score,
      lives: this.lives,
      fish: this.fishEaten,
      fishSinceChest: this.fishSinceChest,
      distance: Math.min(Math.floor(this.distancePx / PIXELS_PER_METRE), this.level.targetMetres),
      speed: (this.speed / this.startSpeed).toFixed(1),
    };
  }

  sendStats() {
    EventBus.emit("stats-changed", this.getStats());
  }
}
