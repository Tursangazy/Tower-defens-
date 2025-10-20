// Game Constants
const CELL_SIZE = 50
const GRID_WIDTH = 24
const GRID_HEIGHT = 16

// Tower Configurations
const TOWER_CONFIGS = {
  arrow: {
    cost: 40,          // slightly cheaper, good early game
    damage: 20,        // slightly reduced for balance
    range: 150,
    fireRate: 1.6,     // slightly faster
    color: "#10b981",
    name: "Arrow",
    description: "Fast attacks",
  },
  cannon: {
    cost: 90,
    damage: 42,
    range: 120,
    fireRate: 0.75,
    color: "#ef4444",
    name: "Cannon",
    description: "High burst damage",
  },
  frost: {
    cost: 70,
    damage: 8,
    range: 140,
    fireRate: 1.1,
    color: "#3b82f6",
    name: "Frost",
    description: "Slows enemies",
  },
  support: {
    cost: 100,
    damage: 0,
    range: 180,
    fireRate: 0,
    color: "#a855f7",
    name: "Support",
    description: "Buffs nearby towers",
  },
}

// Enemy Configurations (base values; per-wave scaling applied at spawn)
const ENEMY_CONFIGS = {
  basic: { health: 90, speed: 22, gold: 8, damage: 1, size: 12, color: "#ef4444" },
  fast: { health: 60, speed: 32, gold: 10, damage: 1, size: 10, color: "#f59e0b" },
  tank: { health: 320, speed: 12, gold: 25, damage: 2, size: 18, color: "#8b5cf6" },
  boss: { health: 1200, speed: 14, gold: 90, damage: 5, size: 25, color: "#dc2626" },
}

// Game Map Class
class GameMap {
  constructor() {
    this.width = GRID_WIDTH
    this.height = GRID_HEIGHT
    this.cellSize = CELL_SIZE
    this.grid = []
    this.path = []
    this.initializeGrid()
    this.createPath()
  }

  initializeGrid() {
    for (let y = 0; y < this.height; y++) {
      this.grid[y] = []
      for (let x = 0; x < this.width; x++) {
        this.grid[y][x] = { type: "grass", tower: null }
      }
    }
  }

  createPath() {
    // Create a winding path similar to the original
    this.path = [
      { x: 0, y: 8 },
      { x: 4, y: 8 },
      { x: 4, y: 4 },
      { x: 8, y: 4 },
      { x: 8, y: 12 },
      { x: 12, y: 12 },
      { x: 12, y: 6 },
      { x: 16, y: 6 },
      { x: 16, y: 10 },
      { x: 20, y: 10 },
      { x: 20, y: 8 },
      { x: 23, y: 8 },
    ]

    // Mark path cells in grid (including intermediate cells between nodes)
    for (let i = 0; i < this.path.length - 1; i++) {
      const start = this.path[i]
      const end = this.path[i + 1]

      let cx = start.x
      let cy = start.y
      const dx = Math.sign(end.x - start.x)
      const dy = Math.sign(end.y - start.y)

      // mark starting cell
      if (cx >= 0 && cx < this.width && cy >= 0 && cy < this.height) {
        this.grid[cy][cx].type = "path"
      }

      // step until reaching end cell
      while (cx !== end.x || cy !== end.y) {
        if (cx !== end.x) cx += dx
        else if (cy !== end.y) cy += dy

        if (cx >= 0 && cx < this.width && cy >= 0 && cy < this.height) {
          this.grid[cy][cx].type = "path"
        }
      }
    }

    // Also ensure last node is in the path array (keeps existing behavior)
    const last = this.path[this.path.length - 1]
    if (last && last.x >= 0 && last.x < this.width && last.y >= 0 && last.y < this.height) {
      this.grid[last.y][last.x].type = "path"
    }
  }

  getPathPosition(progress) {
    const totalSegments = this.path.length - 1
    const segment = Math.min(Math.floor(progress * totalSegments), totalSegments - 1)
    const segmentProgress = progress * totalSegments - segment

    const start = this.path[segment]
    const end = this.path[segment + 1]

    return {
      x: (start.x + (end.x - start.x) * segmentProgress) * this.cellSize + this.cellSize / 2,
      y: (start.y + (end.y - start.y) * segmentProgress) * this.cellSize + this.cellSize / 2,
    }
  }

  canPlaceTower(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return false
    const cell = this.grid[y][x]
    return cell.type === "grass" && !cell.tower
  }

  getCell(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return null
    return this.grid[y][x]
  }
}

// Enemy Manager Class
class EnemyManager {
  constructor() {
    this.enemies = []
    this.nextId = 0
    this.healthMultiplier = 1.0 // updated by WaveManager each wave
  }

  spawnEnemy(type) {
    const config = ENEMY_CONFIGS[type]
    this.enemies.push({
      id: this.nextId++,
      type,
      health: Math.max(1, Math.floor(config.health * this.healthMultiplier)),
      maxHealth: Math.max(1, Math.floor(config.health * this.healthMultiplier)),
      speed: config.speed,
      gold: config.gold,
      damage: config.damage,
      progress: 0,
      effects: [],
    })
  }

  update(deltaTime, map) {
    const reachedEnd = []
    const died = []

    this.enemies = this.enemies.filter((enemy) => {
      // Apply effects
      enemy.effects = enemy.effects.filter((effect) => {
        effect.duration -= deltaTime
        if (effect.type === "burn") {
          enemy.health -= effect.damage * deltaTime
        }
        return effect.duration > 0
      })

      // Calculate speed with slow effect
      let speed = enemy.speed
      const slowEffect = enemy.effects.find((e) => e.type === "slow")
      if (slowEffect) speed *= 1 - slowEffect.amount

      // Move enemy
      enemy.progress += (speed / 1000) * deltaTime

      // Check if reached end
      if (enemy.progress >= 1) {
        reachedEnd.push(enemy)
        return false
      }

      // Check if died
      if (enemy.health <= 0) {
        died.push(enemy)
        return false
      }

      return true
    })

    return { reachedEnd, died }
  }

  getEnemies() {
    return this.enemies
  }

  clear() {
    this.enemies = []
  }
}

// Wave Manager Class
class WaveManager {
  constructor(enemyManager) {
    this.enemyManager = enemyManager
    this.currentWave = 0
    this.waveInProgress = false
    this.spawnTimer = 0
    this.currentEnemyIndex = 0
    this.currentEnemyCount = 0
    this.currentWaveData = null
  }

  startNextWave() {
    if (this.waveInProgress) return

    this.currentWave++
    this.waveInProgress = true
    this.spawnTimer = 0
    this.currentEnemyIndex = 0
    this.currentEnemyCount = 0
    this.currentWaveData = this.generateWave(this.currentWave)

    // Set a simple per-wave HP multiplier (increases difficulty smoothly)
    // Example: wave 1 => 1.0, wave 5 => ~1.48, wave 10 => ~2.08
    const perWaveIncrease = 0.08
    this.enemyManager.healthMultiplier = 1 + (this.currentWave - 1) * perWaveIncrease
  }

  generateWave(waveNumber) {
    const wave = { enemies: [] }

    if (waveNumber === 1) {
      wave.enemies.push({ type: "basic", count: 8, interval: 0.9 })
    } else if (waveNumber === 2) {
      wave.enemies.push({ type: "basic", count: 12, interval: 0.8 })
    } else if (waveNumber === 3) {
      wave.enemies.push({ type: "basic", count: 10, interval: 0.75 })
      wave.enemies.push({ type: "fast", count: 5, interval: 0.6 })
    } else if (waveNumber === 4) {
      wave.enemies.push({ type: "basic", count: 14, interval: 0.7 })
      wave.enemies.push({ type: "tank", count: 2, interval: 1.6 })
    } else if (waveNumber === 5) {
      wave.enemies.push({ type: "fast", count: 10, interval: 0.5 })
      wave.enemies.push({ type: "tank", count: 3, interval: 1.4 })
      wave.enemies.push({ type: "boss", count: 1, interval: 3 })
    } else {
      // gentle scaling for later waves (keeps playability)
      const basicCount = Math.floor(8 + waveNumber * 1.5)
      const fastCount = Math.floor(4 + waveNumber * 0.7)
      const tankCount = Math.floor(1 + waveNumber * 0.3)

      wave.enemies.push({ type: "basic", count: basicCount, interval: Math.max(0.45, 0.8 - waveNumber * 0.01) })
      wave.enemies.push({ type: "fast", count: fastCount, interval: Math.max(0.35, 0.6 - waveNumber * 0.01) })
      wave.enemies.push({ type: "tank", count: tankCount, interval: Math.max(0.9, 1.3 - waveNumber * 0.02) })

      // Boss every 5 waves (one boss, health scaled by enemyManager.healthMultiplier)
      if (waveNumber % 5 === 0) {
        wave.enemies.push({ type: "boss", count: Math.floor(waveNumber / 5), interval: 3 })
      }
    }

    return wave
  }

  update(deltaTime) {
    if (!this.waveInProgress) return

    const currentGroup = this.currentWaveData.enemies[this.currentEnemyIndex]

    if (!currentGroup) {
      // All enemies spawned, wait for them to be defeated
      if (this.enemyManager.getEnemies().length === 0) {
        this.waveInProgress = false
      }
      return
    }

    this.spawnTimer += deltaTime

    // Spawn enemies at intervals
    if (this.spawnTimer >= currentGroup.interval) {
      this.spawnTimer = 0
      this.enemyManager.spawnEnemy(currentGroup.type)
      this.currentEnemyCount++

      // Move to next enemy group
      if (this.currentEnemyCount >= currentGroup.count) {
        this.currentEnemyIndex++
        this.currentEnemyCount = 0
      }
    }
  }

  canStartNextWave() {
    return !this.waveInProgress && this.enemyManager.getEnemies().length === 0
  }

  getCurrentWave() {
    return this.currentWave
  }

  isWaveInProgress() {
    return this.waveInProgress
  }
}

// Tower Manager Class
class TowerManager {
  constructor() {
    this.towers = []
    this.projectiles = []
    this.nextId = 0
  }

  placeTower(type, x, y, map) {
    if (!map.canPlaceTower(x, y)) return null

    const config = TOWER_CONFIGS[type]
    const tower = {
      id: `tower-${this.nextId++}`,
      type,
      x,
      y,
      damage: config.damage,
      range: config.range,
      fireRate: config.fireRate,
      cost: config.cost,
      level: 1,
      cooldown: 0,
    }

    this.towers.push(tower)
    map.grid[y][x].tower = tower
    return tower
  }

  update(deltaTime, enemies, map) {
    // Update tower cooldowns and shoot
    this.towers.forEach((tower) => {
      tower.cooldown -= deltaTime

      // Support towers don't shoot
      if (tower.type === "support") return

      if (tower.cooldown <= 0 && tower.fireRate > 0) {
        const target = this.findTarget(tower, enemies, map)
        if (target) {
          this.shoot(tower, target, map)
          tower.cooldown = 1 / tower.fireRate
        }
      }
    })

    // Update projectiles
    this.projectiles = this.projectiles.filter((projectile) => {
      const target = enemies.find((e) => e.id === projectile.targetId)
      if (!target) return false

      const targetPos = map.getPathPosition(target.progress)
      const dx = targetPos.x - projectile.x
      const dy = targetPos.y - projectile.y
      const distance = Math.sqrt(dx * dx + dy * dy)

      if (distance < 10) {
        this.hitEnemy(projectile, target)
        return false
      }

      const speed = 400
      projectile.x += (dx / distance) * speed * deltaTime
      projectile.y += (dy / distance) * speed * deltaTime

      return true
    })
  }

  findTarget(tower, enemies, map) {
    const towerX = tower.x * map.cellSize + map.cellSize / 2
    const towerY = tower.y * map.cellSize + map.cellSize / 2

    let closestEnemy = null
    let maxProgress = -1

    enemies.forEach((enemy) => {
      const pos = map.getPathPosition(enemy.progress)
      const dx = pos.x - towerX
      const dy = pos.y - towerY
      const distance = Math.sqrt(dx * dx + dy * dy)

      if (distance <= tower.range && enemy.progress > maxProgress) {
        maxProgress = enemy.progress
        closestEnemy = enemy
      }
    })

    return closestEnemy
  }

  shoot(tower, target, map) {
    const towerX = tower.x * map.cellSize + map.cellSize / 2
    const towerY = tower.y * map.cellSize + map.cellSize / 2

    this.projectiles.push({
      x: towerX,
      y: towerY,
      targetId: target.id,
      damage: tower.damage,
      type: tower.type,
    })
  }

  hitEnemy(projectile, enemy) {
    enemy.health -= projectile.damage

    if (projectile.type === "frost") {
      enemy.effects.push({ type: "slow", amount: 0.5, duration: 2 })
    } else if (projectile.type === "cannon") {
      enemy.effects.push({ type: "burn", damage: 3, duration: 3 })
    }
  }

  upgradeTower(towerId) {
    const tower = this.towers.find((t) => t.id === towerId)
    if (!tower) return

    tower.level++
    tower.damage *= 1.2
    tower.range *= 1.1
    tower.fireRate *= 1.15
  }

  sellTower(towerId, map) {
    const towerIndex = this.towers.findIndex((t) => t.id === towerId)
    if (towerIndex === -1) return 0

    const tower = this.towers[towerIndex]
    const sellValue = Math.floor((tower.cost + tower.cost * 0.6 * (tower.level - 1)) * 0.7)

    map.grid[tower.y][tower.x].tower = null
    this.towers.splice(towerIndex, 1)

    return sellValue
  }

  getTowerCost(type) {
    return TOWER_CONFIGS[type].cost
  }

  getTowers() {
    return this.towers
  }

  getProjectiles() {
    return this.projectiles
  }
}

// Renderer Class
class Renderer {
  constructor(ctx, game) {
    this.ctx = ctx
    this.game = game
  }

  render() {
    this.clear()

    if (this.game.state === "menu") {
      this.renderMenu()
    } else if (this.game.state === "defeat") {
      this.renderGameOver()
    } else if (this.game.state === "paused") {
      this.renderMap()
      this.renderTowers()
      this.renderProjectiles()
      this.renderEnemies()
      this.renderPauseMenu()
    } else {
      this.renderMap()
      this.renderTowers()
      this.renderProjectiles()
      this.renderEnemies()
      this.renderTowerPlacement()
      this.renderHUD()
      this.renderTowerMenu()
      this.renderTowerInfoPanel()
    }
  }

  clear() {
    this.ctx.fillStyle = "#1a1a1a"
    this.ctx.fillRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height)
  }

  renderMenu() {
    const { width, height } = this.ctx.canvas
    this.ctx.fillStyle = "#2a2a2a"
    this.ctx.fillRect(0, 0, width, height)

    this.ctx.fillStyle = "#f5e6d3"
    this.ctx.font = "bold 64px sans-serif"
    this.ctx.textAlign = "center"
    this.ctx.fillText("TOWER DEFENSE", width / 2, height / 2 - 50)

    this.ctx.font = "24px sans-serif"
    this.ctx.fillStyle = "#8b7355"
    this.ctx.fillText("Click to Start", width / 2, height / 2 + 50)
  }

  renderGameOver() {
    const { width, height } = this.ctx.canvas
    this.ctx.fillStyle = "rgba(42, 42, 42, 0.95)"
    this.ctx.fillRect(0, 0, width, height)

    this.ctx.fillStyle = "#ff4444"
    this.ctx.font = "bold 64px sans-serif"
    this.ctx.textAlign = "center"
    this.ctx.fillText("GAME OVER", width / 2, height / 2 - 50)

    this.ctx.font = "32px sans-serif"
    this.ctx.fillStyle = "#f5e6d3"
    this.ctx.fillText(`Final Score: ${this.game.score}`, width / 2, height / 2 + 20)
    this.ctx.fillText(`Wave: ${this.game.wave}`, width / 2, height / 2 + 70)

    this.ctx.font = "20px sans-serif"
    this.ctx.fillStyle = "#8b7355"
    this.ctx.fillText("Refresh to play again", width / 2, height / 2 + 130)
  }

  renderPauseMenu() {
    const { width, height } = this.ctx.canvas
    this.ctx.fillStyle = "rgba(0, 0, 0, 0.7)"
    this.ctx.fillRect(0, 0, width, height)

    this.ctx.fillStyle = "#f5e6d3"
    this.ctx.font = "bold 64px sans-serif"
    this.ctx.textAlign = "center"
    this.ctx.fillText("PAUSED", width / 2, height / 2 - 20)

    this.ctx.font = "24px sans-serif"
    this.ctx.fillStyle = "#8b7355"
    this.ctx.fillText("Press ESC to resume", width / 2, height / 2 + 40)
  }

  renderMap() {
    const map = this.game.map

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const cell = map.grid[y][x]
        const screenX = x * CELL_SIZE
        const screenY = y * CELL_SIZE

        this.ctx.fillStyle = cell.type === "path" ? "#8b7355" : "#4a7c59"
        this.ctx.fillRect(screenX, screenY, CELL_SIZE, CELL_SIZE)

        this.ctx.strokeStyle = "#2a2a2a"
        this.ctx.lineWidth = 1
        this.ctx.strokeRect(screenX, screenY, CELL_SIZE, CELL_SIZE)
      }
    }

    this.renderPathIndicators()
  }

  renderPathIndicators() {
    const path = this.game.map.path

    for (let i = 0; i < path.length - 1; i++) {
      const current = path[i]
      const next = path[i + 1]

      const centerX = current.x * CELL_SIZE + CELL_SIZE / 2
      const centerY = current.y * CELL_SIZE + CELL_SIZE / 2
      const nextX = next.x * CELL_SIZE + CELL_SIZE / 2
      const nextY = next.y * CELL_SIZE + CELL_SIZE / 2

      this.ctx.strokeStyle = "#6b5d4f"
      this.ctx.lineWidth = 3
      this.ctx.beginPath()
      this.ctx.moveTo(centerX, centerY)
      this.ctx.lineTo(nextX, nextY)
      this.ctx.stroke()

      const angle = Math.atan2(nextY - centerY, nextX - centerX)
      const headLength = 10
      this.ctx.beginPath()
      this.ctx.moveTo(nextX, nextY)
      this.ctx.lineTo(
        nextX - headLength * Math.cos(angle - Math.PI / 6),
        nextY - headLength * Math.sin(angle - Math.PI / 6),
      )
      this.ctx.moveTo(nextX, nextY)
      this.ctx.lineTo(
        nextX - headLength * Math.cos(angle + Math.PI / 6),
        nextY - headLength * Math.sin(angle + Math.PI / 6),
      )
      this.ctx.stroke()
    }
  }

  renderEnemies() {
    const enemies = this.game.enemyManager.getEnemies()
    enemies.forEach((enemy) => {
      const pos = this.game.map.getPathPosition(enemy.progress)
      this.renderEnemy(enemy, pos.x, pos.y)
    })
  }

  renderEnemy(enemy, x, y) {
    const config = ENEMY_CONFIGS[enemy.type]
    const size = config.size

    this.ctx.fillStyle = config.color
    this.ctx.beginPath()
    this.ctx.arc(x, y, size, 0, Math.PI * 2)
    this.ctx.fill()

    this.ctx.strokeStyle = "#1a1a1a"
    this.ctx.lineWidth = 2
    this.ctx.stroke()

    // Health bar
    const barWidth = size * 2
    const barHeight = 4
    const barX = x - barWidth / 2
    const barY = y - size - 8

    this.ctx.fillStyle = "#2a2a2a"
    this.ctx.fillRect(barX, barY, barWidth, barHeight)

    const healthPercent = enemy.health / enemy.maxHealth
    this.ctx.fillStyle = healthPercent > 0.5 ? "#4ade80" : healthPercent > 0.25 ? "#fbbf24" : "#ef4444"
    this.ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight)

    // Effect indicators
    const slowEffect = enemy.effects.find((e) => e.type === "slow")
    const burnEffect = enemy.effects.find((e) => e.type === "burn")

    if (slowEffect) {
      this.ctx.fillStyle = "#60a5fa"
      this.ctx.beginPath()
      this.ctx.arc(x - size / 2, y - size / 2, 4, 0, Math.PI * 2)
      this.ctx.fill()
    }

    if (burnEffect) {
      this.ctx.fillStyle = "#f97316"
      this.ctx.beginPath()
      this.ctx.arc(x + size / 2, y - size / 2, 4, 0, Math.PI * 2)
      this.ctx.fill()
    }
  }

  renderTowers() {
    const towers = this.game.towerManager.getTowers()

    towers.forEach((tower) => {
      const x = tower.x * CELL_SIZE + CELL_SIZE / 2
      const y = tower.y * CELL_SIZE + CELL_SIZE / 2

      // Show range if selected
      if (this.game.selectedTower === tower.id) {
        this.ctx.fillStyle = "rgba(100, 150, 255, 0.1)"
        this.ctx.strokeStyle = "rgba(100, 150, 255, 0.3)"
        this.ctx.lineWidth = 2
        this.ctx.beginPath()
        this.ctx.arc(x, y, tower.range, 0, Math.PI * 2)
        this.ctx.fill()
        this.ctx.stroke()
      }

      // Tower base
      const baseSize = 20
      this.ctx.fillStyle = "#2a2a2a"
      this.ctx.fillRect(x - baseSize / 2, y - baseSize / 2, baseSize, baseSize)

      // Tower
      const config = TOWER_CONFIGS[tower.type]
      this.ctx.fillStyle = config.color
      this.ctx.beginPath()
      this.ctx.arc(x, y, 12, 0, Math.PI * 2)
      this.ctx.fill()

      this.ctx.strokeStyle = "#1a1a1a"
      this.ctx.lineWidth = 2
      this.ctx.stroke()

      // Level indicator
      if (tower.level > 1) {
        this.ctx.fillStyle = "#fbbf24"
        this.ctx.font = "bold 12px sans-serif"
        this.ctx.textAlign = "center"
        this.ctx.fillText(`${tower.level}`, x, y - 18)
      }
    })
  }

  renderProjectiles() {
    const projectiles = this.game.towerManager.getProjectiles()

    projectiles.forEach((projectile) => {
      const config = TOWER_CONFIGS[projectile.type]
      this.ctx.fillStyle = config.color
      this.ctx.beginPath()
      this.ctx.arc(projectile.x, projectile.y, 4, 0, Math.PI * 2)
      this.ctx.fill()

      this.ctx.strokeStyle = config.color
      this.ctx.lineWidth = 2
      this.ctx.globalAlpha = 0.5
      this.ctx.stroke()
      this.ctx.globalAlpha = 1
    })
  }

  renderTowerPlacement() {
    if (!this.game.selectedTowerType || !this.game.hoveredCell) return

    const x = this.game.hoveredCell.x * CELL_SIZE
    const y = this.game.hoveredCell.y * CELL_SIZE
    const canPlace = this.game.map.canPlaceTower(this.game.hoveredCell.x, this.game.hoveredCell.y)
    const cost = this.game.towerManager.getTowerCost(this.game.selectedTowerType)
    const canAfford = this.game.gold >= cost

    this.ctx.fillStyle = canPlace && canAfford ? "rgba(100, 255, 100, 0.3)" : "rgba(255, 100, 100, 0.3)"
    this.ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE)

    if (canPlace) {
      const centerX = x + CELL_SIZE / 2
      const centerY = y + CELL_SIZE / 2
      const config = TOWER_CONFIGS[this.game.selectedTowerType]

      this.ctx.fillStyle = "rgba(100, 150, 255, 0.1)"
      this.ctx.strokeStyle = "rgba(100, 150, 255, 0.3)"
      this.ctx.lineWidth = 2
      this.ctx.beginPath()
      this.ctx.arc(centerX, centerY, config.range, 0, Math.PI * 2)
      this.ctx.fill()
      this.ctx.stroke()

      this.ctx.fillStyle = config.color
      this.ctx.globalAlpha = 0.7
      this.ctx.beginPath()
      this.ctx.arc(centerX, centerY, 12, 0, Math.PI * 2)
      this.ctx.fill()
      this.ctx.globalAlpha = 1
    }
  }

  renderTowerMenu() {
    const menuX = 20
    const menuY = 20
    const buttonSize = 60
    const padding = 10

    const towers = [
      { type: "arrow", key: "1" },
      { type: "cannon", key: "2" },
      { type: "frost", key: "3" },
      { type: "support", key: "4" },
    ]

    towers.forEach((tower, index) => {
      const x = menuX + index * (buttonSize + padding)
      const y = menuY
      const config = TOWER_CONFIGS[tower.type]
      const canAfford = this.game.gold >= config.cost
      const isSelected = this.game.selectedTowerType === tower.type

      this.ctx.fillStyle = isSelected ? "rgba(100, 150, 255, 0.5)" : "rgba(42, 42, 42, 0.8)"
      this.ctx.fillRect(x, y, buttonSize, buttonSize)

      this.ctx.strokeStyle = canAfford ? "#4ade80" : "#ef4444"
      this.ctx.lineWidth = 2
      this.ctx.strokeRect(x, y, buttonSize, buttonSize)

      this.ctx.fillStyle = config.color
      this.ctx.beginPath()
      this.ctx.arc(x + buttonSize / 2, y + buttonSize / 2 - 5, 12, 0, Math.PI * 2)
      this.ctx.fill()

      this.ctx.fillStyle = canAfford ? "#f5e6d3" : "#ef4444"
      this.ctx.font = "bold 12px sans-serif"
      this.ctx.textAlign = "center"
      this.ctx.fillText(`$${config.cost}`, x + buttonSize / 2, y + buttonSize - 8)

      this.ctx.fillStyle = "#8b7355"
      this.ctx.font = "10px sans-serif"
      this.ctx.fillText(tower.key, x + buttonSize - 8, y + 12)
    })
  }

  renderTowerInfoPanel() {
    if (!this.game.selectedTower) return

    const tower = this.game.towerManager.getTowers().find((t) => t.id === this.game.selectedTower)
    if (!tower) return

    const panelWidth = 250
    const panelHeight = 280
    const panelX = this.ctx.canvas.width - panelWidth - 20
    const panelY = 100

    this.ctx.fillStyle = "rgba(42, 42, 42, 0.95)"
    this.ctx.fillRect(panelX, panelY, panelWidth, panelHeight)

    this.ctx.strokeStyle = "#8b7355"
    this.ctx.lineWidth = 3
    this.ctx.strokeRect(panelX, panelY, panelWidth, panelHeight)

    const config = TOWER_CONFIGS[tower.type]
    this.ctx.fillStyle = "#f5e6d3"
    this.ctx.font = "bold 24px sans-serif"
    this.ctx.textAlign = "left"
    this.ctx.fillText(`${config.name} Tower`, panelX + 15, panelY + 35)

    this.ctx.font = "18px sans-serif"
    this.ctx.fillStyle = "#fbbf24"
    this.ctx.fillText(`Level ${tower.level}`, panelX + 15, panelY + 60)

    const stats = [
      { label: "Damage", value: Math.floor(tower.damage) },
      { label: "Range", value: Math.floor(tower.range) },
      { label: "Fire Rate", value: tower.fireRate.toFixed(2) },
    ]

    this.ctx.font = "16px sans-serif"
    this.ctx.fillStyle = "#f5e6d3"
    stats.forEach((stat, index) => {
      const y = panelY + 95 + index * 25
      this.ctx.fillText(`${stat.label}:`, panelX + 15, y)
      this.ctx.fillStyle = "#4ade80"
      this.ctx.textAlign = "right"
      this.ctx.fillText(String(stat.value), panelX + panelWidth - 15, y)
      this.ctx.textAlign = "left"
      this.ctx.fillStyle = "#f5e6d3"
    })

    this.ctx.font = "14px sans-serif"
    this.ctx.fillStyle = "#8b7355"
    this.ctx.fillText("Special:", panelX + 15, panelY + 185)
    this.ctx.fillStyle = "#a855f7"
    this.ctx.fillText(config.description, panelX + 15, panelY + 205)

    const upgradeCost = Math.floor(tower.cost * 0.6 * tower.level)
    const canAffordUpgrade = this.game.gold >= upgradeCost
    const buttonY = panelY + panelHeight - 80

    this.ctx.fillStyle = canAffordUpgrade ? "rgba(74, 222, 128, 0.2)" : "rgba(100, 100, 100, 0.2)"
    this.ctx.fillRect(panelX + 15, buttonY, panelWidth - 30, 30)
    this.ctx.strokeStyle = canAffordUpgrade ? "#4ade80" : "#6b7280"
    this.ctx.lineWidth = 2
    this.ctx.strokeRect(panelX + 15, buttonY, panelWidth - 30, 30)

    this.ctx.fillStyle = canAffordUpgrade ? "#f5e6d3" : "#6b7280"
    this.ctx.font = "bold 16px sans-serif"
    this.ctx.textAlign = "center"
    this.ctx.fillText(`Upgrade ($${upgradeCost})`, panelX + panelWidth / 2, buttonY + 20)

    const sellValue = Math.floor((tower.cost + tower.cost * 0.6 * (tower.level - 1)) * 0.7)
    const sellButtonY = buttonY + 40

    this.ctx.fillStyle = "rgba(239, 68, 68, 0.2)"
    this.ctx.fillRect(panelX + 15, sellButtonY, panelWidth - 30, 30)
    this.ctx.strokeStyle = "#ef4444"
    this.ctx.lineWidth = 2
    this.ctx.strokeRect(panelX + 15, sellButtonY, panelWidth - 30, 30)

    this.ctx.fillStyle = "#f5e6d3"
    this.ctx.font = "bold 16px sans-serif"
    this.ctx.fillText(`Sell ($${sellValue})`, panelX + panelWidth / 2, sellButtonY + 20)

    this.ctx.textAlign = "left"
  }

  renderHUD() {
    const padding = 20
    const hudHeight = 100
    const { width, height } = this.ctx.canvas

    this.ctx.fillStyle = "rgba(42, 42, 42, 0.9)"
    this.ctx.fillRect(0, height - hudHeight, width, hudHeight)

    this.ctx.fillStyle = "#f5e6d3"
    this.ctx.font = "bold 24px sans-serif"
    this.ctx.textAlign = "left"

    const stats = [
      `Gold: ${this.game.gold}`,
      `Lives: ${this.game.lives}`,
      `Wave: ${this.game.wave}`,
      `Score: ${this.game.score}`,
    ]

    stats.forEach((stat, index) => {
      this.ctx.fillText(stat, padding + index * 200, height - hudHeight / 2 + 8)
    })

    if (this.game.waveManager.canStartNextWave()) {
      this.ctx.fillStyle = "#4ade80"
      this.ctx.font = "bold 20px sans-serif"
      this.ctx.textAlign = "right"
      this.ctx.fillText("Press SPACE for next wave", width - padding, height - hudHeight / 2 + 8)
    }
  }
}

// Main Game Class
class Game {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext("2d")
    this.map = new GameMap()
    this.enemyManager = new EnemyManager()
    this.waveManager = new WaveManager(this.enemyManager)
    this.towerManager = new TowerManager()
    this.renderer = new Renderer(this.ctx, this)

    this.state = "menu"
    this.gold = 300
    this.lives = 20
    this.wave = 0
    this.score = 0

    this.selectedTowerType = null
    this.hoveredCell = null
    this.selectedTower = null

    this.lastTime = 0
    this.animationFrameId = null

    this.setupEventListeners()
  }

  setupEventListeners() {
    this.canvas.addEventListener("click", this.handleClick.bind(this))
    this.canvas.addEventListener("mousemove", this.handleMouseMove.bind(this))
    document.addEventListener("keydown", this.handleKeyDown.bind(this))
  }

  handleClick(event) {
    // convert mouse event to canvas internal coordinates (account for CSS scaling/border)
    const rect = this.canvas.getBoundingClientRect()
    const scaleX = this.canvas.width / rect.width
    const scaleY = this.canvas.height / rect.height
    const canvasX = (event.clientX - rect.left) * scaleX
    const canvasY = (event.clientY - rect.top) * scaleY

    if (this.state === "menu") {
      this.state = "playing"
      this.start()
      return
    }

    if (this.state === "paused") return

    if (this.checkTowerPanelClick(canvasX, canvasY)) return
    if (this.checkTowerMenuClick(canvasX, canvasY)) return

    const gridX = Math.floor(canvasX / CELL_SIZE)
    const gridY = Math.floor(canvasY / CELL_SIZE)

    if (this.selectedTowerType) {
      this.placeTower(gridX, gridY)
    } else {
      const cell = this.map.getCell(gridX, gridY)
      this.selectedTower = cell?.tower ? cell.tower.id : null
    }
  }

  checkTowerPanelClick(x, y) {
    if (!this.selectedTower) return false

    const tower = this.towerManager.getTowers().find((t) => t.id === this.selectedTower)
    if (!tower) return false

    const panelWidth = 250
    const panelHeight = 280
    const panelX = this.canvas.width - panelWidth - 20
    const panelY = 100

    if (x < panelX || x > panelX + panelWidth || y < panelY || y > panelY + panelHeight) {
      return false
    }

    const upgradeButtonY = panelY + panelHeight - 80
    if (x >= panelX + 15 && x <= panelX + panelWidth - 15 && y >= upgradeButtonY && y <= upgradeButtonY + 30) {
      this.upgradeTower(tower.id)
      return true
    }

    const sellButtonY = upgradeButtonY + 40
    if (x >= panelX + 15 && x <= panelX + panelWidth - 15 && y >= sellButtonY && y <= sellButtonY + 30) {
      this.sellTower(tower.id)
      return true
    }

    return true
  }

  checkTowerMenuClick(x, y) {
    const menuX = 20
    const menuY = 20
    const buttonSize = 60
    const padding = 10

    const towers = ["arrow", "cannon", "frost", "support"]

    for (let i = 0; i < towers.length; i++) {
      const btnX = menuX + i * (buttonSize + padding)
      const btnY = menuY

      if (x >= btnX && x <= btnX + buttonSize && y >= btnY && y <= btnY + buttonSize) {
        const cost = this.towerManager.getTowerCost(towers[i])
        if (this.gold >= cost) {
          this.selectedTowerType = towers[i]
        }
        return true
      }
    }

    return false
  }

  handleMouseMove(event) {
    // convert mouse to canvas internal coordinates (handle scaling)
    const rect = this.canvas.getBoundingClientRect()
    const scaleX = this.canvas.width / rect.width
    const scaleY = this.canvas.height / rect.height
    const canvasX = (event.clientX - rect.left) * scaleX
    const canvasY = (event.clientY - rect.top) * scaleY

    const gridX = Math.floor(canvasX / CELL_SIZE)
    const gridY = Math.floor(canvasY / CELL_SIZE)

    if (gridX >= 0 && gridX < this.map.width && gridY >= 0 && gridY < this.map.height) {
      this.hoveredCell = { x: gridX, y: gridY }
    } else {
      this.hoveredCell = null
    }

    this.updateCursor(canvasX, canvasY)
  }

  updateCursor(x, y) {
    let cursor = "default"

    const menuX = 20
    const menuY = 20
    const buttonSize = 60
    const padding = 10

    for (let i = 0; i < 4; i++) {
      const btnX = menuX + i * (buttonSize + padding)
      const btnY = menuY
      if (x >= btnX && x <= btnX + buttonSize && y >= btnY && y <= btnY + buttonSize) {
        cursor = "pointer"
      }
    }

    if (this.selectedTower) {
      const panelWidth = 250
      const panelHeight = 280
      const panelX = this.canvas.width - panelWidth - 20
      const panelY = 100
      const buttonY = panelY + panelHeight - 80

      if (x >= panelX + 15 && x <= panelX + panelWidth - 15) {
        if ((y >= buttonY && y <= buttonY + 30) || (y >= buttonY + 40 && y <= buttonY + 70)) {
          cursor = "pointer"
        }
      }
    }

    if (this.selectedTowerType) {
      cursor = "crosshair"
    }

    this.canvas.style.cursor = cursor
  }

  handleKeyDown(event) {
    switch (event.key) {
      case "Escape":
        if (this.state === "playing") {
          if (this.selectedTowerType || this.selectedTower) {
            this.selectedTowerType = null
            this.selectedTower = null
          } else {
            this.state = "paused"
          }
        } else if (this.state === "paused") {
          this.state = "playing"
        }
        break
      case " ":
        event.preventDefault()
        if (this.state === "playing") {
          this.startNextWave()
        }
        break
      case "1":
      case "2":
      case "3":
      case "4":
        this.selectTowerByKey(event.key)
        break
    }
  }

  selectTowerByKey(key) {
    const towers = ["arrow", "cannon", "frost", "support"]
    const index = Number.parseInt(key) - 1
    if (index >= 0 && index < towers.length) {
      const cost = this.towerManager.getTowerCost(towers[index])
      if (this.gold >= cost) {
        this.selectedTowerType = towers[index]
      }
    }
  }

  start() {
    this.lastTime = performance.now()
    this.gameLoop(this.lastTime)
  }

  gameLoop(currentTime) {
    const deltaTime = (currentTime - this.lastTime) / 1000
    this.lastTime = currentTime

    const cappedDelta = Math.min(deltaTime, 0.1)

    this.update(cappedDelta, currentTime)
    this.renderer.render()

    this.animationFrameId = requestAnimationFrame(this.gameLoop.bind(this))
  }

  update(deltaTime, currentTime) {
    if (this.state !== "playing") return

    this.waveManager.update(deltaTime)
    this.wave = this.waveManager.getCurrentWave()

    const { reachedEnd, died } = this.enemyManager.update(deltaTime, this.map)

    reachedEnd.forEach((enemy) => {
      this.lives -= enemy.damage
      if (this.lives <= 0) {
        this.state = "defeat"
      }
    })

    died.forEach((enemy) => {
      this.gold += enemy.gold
      this.score += enemy.gold * 10
    })

    this.towerManager.update(deltaTime, this.enemyManager.getEnemies(), this.map, currentTime)

    if (this.wave === 0 && this.waveManager.canStartNextWave()) {
      this.waveManager.startNextWave()
    }
  }

  startNextWave() {
    if (this.waveManager.canStartNextWave()) {
      this.waveManager.startNextWave()
    }
  }

  placeTower(gridX, gridY) {
    if (!this.selectedTowerType) return false

    const cost = this.towerManager.getTowerCost(this.selectedTowerType)
    if (this.gold < cost) return false

    const tower = this.towerManager.placeTower(this.selectedTowerType, gridX, gridY, this.map)
    if (tower) {
      this.gold -= cost
      this.selectedTowerType = null
      return true
    }
    return false
  }

  upgradeTower(towerId) {
    const tower = this.towerManager.getTowers().find((t) => t.id === towerId)
    if (!tower) return false

    const cost = Math.floor(tower.cost * 0.6 * tower.level)
    if (this.gold < cost) return false

    this.towerManager.upgradeTower(towerId)
    this.gold -= cost
    return true
  }

  sellTower(towerId) {
    const sellValue = this.towerManager.sellTower(towerId, this.map)
    if (sellValue > 0) {
      this.gold += sellValue
      this.selectedTower = null
      return true
    }
    return false
  }
}

// Initialize the game
const canvas = document.getElementById("gameCanvas")
const game = new Game(canvas)
