// server/session.js
const fs = require('fs');
const path = require('path');
const os = require('os'); // <--- MUST BE INCLUDED
const { itemDB } = require('./itemDatabase');
const { getStarterItems } = require('./starterItems');

class SessionCrypto {
  constructor() {
    this.key = null;
  }

  init(keyBuffer) {
    this.key = keyBuffer;
  }

  decrypt(buf) {
    return buf;
  }

  encrypt(buf) {
    return buf;
  }
}

class GameSession {
  /**
   * @param {net.Socket} socket
   * @param {Object} config { characterName, gender, honeyName, eventId }
   */
  constructor(socket, config = {}) {
    this.socket = socket;
    this.state = 'INIT';
    this.crypto = new SessionCrypto();
    this.userId = 0;
    this.characterId = 1001;

    const defaults = {
      characterName: '[DEV]Kijuwoo~',
      gender: 2,
      honeyName: '',
      eventId: 5,
    };
    const cfg = { ...defaults, ...config };

    this.characterName = cfg.characterName || '[DEV]Kijuwoo~';
    this.gender = cfg.gender === 1 || cfg.gender === 2 ? cfg.gender : 2;
    this.honeyName = (cfg.honeyName || '').trim();
    this.activeEvent =
      typeof cfg.eventId === 'number' ? cfg.eventId : defaults.eventId;

    this.characterLevel = 60;
    this.honeyPoints = 500;
    this.selectedServer = 0;
    this.selectedChannel = 0;
    this.currentRoomId = null;
    this.channelListSent = false;
    this.encryptInitSent = false;
    this.inventorySent = false;
    this.nextUniqueId = 1000;
    this.timeSyncCount = 0;

    this.cumulativeScore = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.boosterGauge = 0;
    this.boosterActive = false;
    this.boosterActivationTime = 0;
    this.boosterDuration = 0;
    this.boosterBeatsLeft = 0;
    this.perfectGauge = 0;
    this.boosterMultiplier = 1;

    this.cash = 99999;
    this.points = 99999;
    this.inventory = new Map();

    const genderName = this.gender === 2 ? 'Female' : 'Male';
    console.log(
      `[SESSION] New session for ${genderName} "${this.characterName}" (event=${this.activeEvent})`
    );

    const loaded = this.loadFromDiskIfAvailable();
    if (!loaded) {
      this.initializeDefaultItems();
    }
  }


  initializeDefaultItems() {
    const genderName = this.gender === 2 ? 'Female' : 'Male';
    console.log(`[INVENTORY] Initializing for ${genderName} character`);

    const defaultSlots = [
      { slot: 0x0b, name: 'Hair' },
      { slot: 0x0c, name: 'Face' },
      { slot: 0x0d, name: 'Jacket' },
      { slot: 0x0e, name: 'Gloves' },
      { slot: 0x0f, name: 'Pants' },
      { slot: 0x10, name: 'Shoes' },
    ];

    for (const { slot, name } of defaultSlots) {
      const defaultItem = itemDB.findDefaultItem(slot, this.gender);

      if (defaultItem) {
        const key = (slot << 16) | defaultItem.itemTypeId;

        if (this.inventory.has(key)) continue;

        this.inventory.set(key, {
          uniqueId: this.getNextUniqueId(),
          slot: slot,
          category: defaultItem.category,
          itemTypeId: defaultItem.itemTypeId,
          variantId: defaultItem.variantId,
          typeFlag: defaultItem.typeFlag || 0,
          quantity: 1,
          equipped: 1,
          duration: 10000,
        });
      } else {
        console.warn(`[INVENTORY] Default ${name} not found`);
      }
    }

    const starterItems = getStarterItems(this.gender);

    for (const itemDef of starterItems) {
      const {
        category,
        itemTypeId,
        variantId = 0,
        equipped = 0,
        duration = 10000,
        quantity = 1,
      } = itemDef;

      const dbItem = itemDB.get(category, itemTypeId, variantId);
      if (!dbItem) continue;

      const key = (category << 16) | itemTypeId;
      if (this.inventory.has(key)) continue;

      this.inventory.set(key, {
        uniqueId: this.getNextUniqueId(),
        slot: category,
        category: dbItem.category,
        itemTypeId: dbItem.itemTypeId,
        variantId: dbItem.variantId,
        typeFlag: dbItem.typeFlag || 0,
        quantity: quantity,
        equipped: equipped,
        duration: duration,
      });
    }

    console.log(`[INVENTORY] Total items: ${this.inventory.size}`);
  }

  addInventoryItem(slot, itemType, itemId, quantity = 1) {
    this.inventory.set(slot, {
      uniqueId: this.getNextUniqueId(),
      slot: slot,
      type: itemType,
      itemId: itemId,
      quantity: quantity,
      equipped: 0,
    });
  }

  getInventoryItem(slot) {
    return this.inventory.get(slot);
  }

  removeInventoryItem(slot) {
    this.inventory.delete(slot);
  }

  getInventoryItemByKey(key) {
    return this.inventory.get(key);
  }

  getInventoryItemsBySlot(slot) {
    const items = [];
    for (const [key, item] of this.inventory) {
      if (item.slot === slot) {
        items.push(item);
      }
    }
    return items;
  }

  hasItem(slot, itemId) {
    const key = (slot << 16) | itemId;
    return this.inventory.has(key);
  }

  setState(newState) {
    console.log(`[SESSION] State: ${this.state} -> ${newState}`);
    this.state = newState;
  }

  reset() {
    this.encryptInitSent = false;
  }

  getCurrentRoom() {
    if (!this.currentRoomId) return null;
    return global.rooms.get(this.currentRoomId);
  }

getSaveFilePath() {
  const safeName =
    (this.characterName || 'character').replace(/[^a-z0-9_\-]/gi, '_') || 'character';
  const fileName = `${safeName}_${this.gender}.json`;
  
  // Define a distinct folder name for your application
  const appFolderName = 'iDatePHEmulator'; // Use your actual app name, e.g., 'HeroQuest'

  // Construct the save directory using the user's home folder
  // Example path on Windows: C:\Users\user\MyGameSaves\saved
  const saveDir = path.join(os.homedir(), appFolderName, 'saved'); 
  
  // LOG THE PATH: This is crucial for debugging
  console.log(`Attempting to save file to directory: ${saveDir}`); 
  
  // Check and create the directory (MUST be synchronous before writing)
  try {
    if (!fs.existsSync(saveDir)) {
      fs.mkdirSync(saveDir, { recursive: true });
    }
  } catch (error) {
    // If the mkdirSync fails, log the full error
    console.error(`Failed to create save directory at ${saveDir}:`, error);
    // If this fails, the error is likely a permission issue
  }

  // Return the full path to the file
  return path.join(saveDir, fileName);
}

  saveToDisk() {
    try {
      const savePath = this.getSaveFilePath();
      const dir = path.dirname(savePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const payload = {
        meta: {
          characterName: this.characterName,
          gender: this.gender,
          honeyName: this.honeyName,
          activeEvent: this.activeEvent,
          cash: this.cash,
          points: this.points,
        },
        inventory: Array.from(this.inventory.values()),
      };

      fs.writeFileSync(savePath, JSON.stringify(payload, null, 2), 'utf8');
      console.log(
        `[SAVE] Saved character "${this.characterName}" with ${this.inventory.size} items to ${savePath}`
      );
      return { ok: true };
    } catch (err) {
      console.error(`[SAVE] Failed to save "${this.characterName}":`, err);
      return { ok: false, error: err.message || String(err) };
    }
  }

  loadFromDiskIfAvailable() {
    const savePath = this.getSaveFilePath();
    try {
      if (!fs.existsSync(savePath)) {
        return false;
      }

      const raw = fs.readFileSync(savePath, 'utf8');
      const data = JSON.parse(raw);

      if (!data || !Array.isArray(data.inventory)) {
        console.warn(`[SAVE] Invalid save data in ${savePath}`);
        return false;
      }

      this.inventory.clear();
      let maxUid = this.nextUniqueId || 1000;

      for (const item of data.inventory) {
        if (
          typeof item.slot !== 'number' ||
          typeof item.itemTypeId !== 'number' ||
          typeof item.category !== 'number'
        ) {
          continue;
        }

        const key = (item.slot << 16) | item.itemTypeId;

        this.inventory.set(key, {
          uniqueId: item.uniqueId || ++maxUid,
          slot: item.slot,
          category: item.category,
          itemTypeId: item.itemTypeId,
          variantId: item.variantId || 0,
          typeFlag: item.typeFlag || 0,
          quantity: item.quantity || 1,
          equipped: item.equipped || 0,
          duration: item.duration || 0,
        });
      }

      this.nextUniqueId = maxUid + 1;
      console.log(
        `[SAVE] Loaded character "${this.characterName}" from ${savePath} (${this.inventory.size} items).`
      );
      return true;
    } catch (err) {
      console.error(`[SAVE] Failed to load save for "${this.characterName}":`, err);
      return false;
    }
  }

  resetToDefaults() {
    // Reset in-memory inventory to starter/default items
    this.inventory.clear();
    this.nextUniqueId = 1000;

    // re-add default + starter items
    this.initializeDefaultItems();

    // Delete the saved JSON file (so future sessions also start clean)
    const savePath = this.getSaveFilePath();
    let deleted = false;

    try {
      if (fs.existsSync(savePath)) {
        fs.unlinkSync(savePath);
        deleted = true;
        console.log(
          `[SAVE] Deleted save file for "${this.characterName}" at ${savePath}`
        );
      } else {
        console.log(
          `[SAVE] No save file to delete for "${this.characterName}" (${savePath})`
        );
      }

      return { ok: true, deleted };
    } catch (err) {
      console.error(
        `[SAVE] Failed to delete save for "${this.characterName}":`,
        err
      );
      return {
        ok: false,
        deleted,
        error: err.message || String(err),
      };
    }
  }

  getNextUniqueId() {
    return this.nextUniqueId++;
  }

  getNextUniqueId() {
    return this.nextUniqueId++;
  }
}

class Room {
  constructor(id, title, creatorSession) {
    this.id = id;
    this.title = title;
    this.masterId = creatorSession.characterId;
    this.stageId = 2;
    this.musicId = 1;
    this.gameMode = 10;
    this.keyMode = 0;
    this.isPrivate = 0;
    this.players = new Map();
    this.gameInProgress = false;
    this.addPlayer(creatorSession);
  }

 addPlayer(session) {
   this.players.set(session.characterId, {
     id: session.characterId,
     name: session.characterName,
     level: session.characterLevel,
     isMaster: session.characterId === this.masterId,
     socket: session.socket,
   });
 }

  removePlayer(playerId) {
    this.players.delete(playerId);
  }

  broadcast(packet, excludeId = null) {
    for (const [id, player] of this.players) {
      if (id !== excludeId && player.socket) {
        player.socket.write(packet);
      }
    }
  }

  broadcastToAll(packet) {
    this.broadcast(packet, null);
  }
}

module.exports = { GameSession, Room, SessionCrypto };
