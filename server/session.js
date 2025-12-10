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
   * @param {Object} config {
   *   characterName, gender, honeyName, eventId,
   *   hairId, faceId, jacketId, glovesId, pantsId, shoesId,
   *   braceletId, bagId, glassesId, earringId, titleId,
   *   petId, nicknameColorId, chatColorId, setItemId
   * }
   */
  constructor(socket, config = {}) {
    this.socket = socket;
    this.state = 'INIT';
    this.crypto = new SessionCrypto();
    this.userId = 0;
    this.characterId = 1001;

    const defaults = {
      characterName: 'PlayerOne',
      gender: 2,
      honeyName: '',
      eventId: 5,
    };
    const cfg = { ...defaults, ...config };

    this.characterName = cfg.characterName || 'PlayerOne';
    this.gender = cfg.gender === 1 || cfg.gender === 2 ? cfg.gender : 2;
    this.honeyName = (cfg.honeyName || '').trim();
    this.activeEvent =
      typeof cfg.eventId === 'number' ? cfg.eventId : defaults.eventId;

    this.appearance = {
      hairId:          cfg.hairId   ?? null,
      faceId:          cfg.faceId   ?? null,
      jacketId:        cfg.jacketId ?? null,
      glovesId:        cfg.glovesId ?? null,
      pantsId:         cfg.pantsId  ?? null,
      shoesId:         cfg.shoesId  ?? null,
      braceletId:      cfg.braceletId      ?? null,
      bagId:           cfg.bagId           ?? null,
      glassesId:       cfg.glassesId       ?? null,
      earringId:       cfg.earringId       ?? null,
      titleId:         cfg.titleId         ?? null,
      petId:           cfg.petId           ?? null,
      nicknameColorId: cfg.nicknameColorId ?? null,
      chatColorId:     cfg.chatColorId     ?? null,
      setItemId:       cfg.setItemId       ?? null,
    };

    this.characterLevel = 17;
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

    this.cash = 1000;
    this.points = 9000;
    this.inventory = new Map();

    const genderName = this.gender === 2 ? 'Female' : 'Male';
    console.log(
      `[SESSION] New session for ${genderName} "${this.characterName}" (event=${this.activeEvent})`
    );

    this.initializeDefaultItems();
  }

  initializeDefaultItems() {
    console.log('[DEBUG] initializeDefaultItems running. Appearance:', this.appearance);
    const genderName = this.gender === 2 ? 'Female' : 'Male';
    console.log(
      `[INVENTORY] Initializing for ${genderName} character with appearance:`,
      this.appearance
    );

    // Base clothing (hair/face/jacket/gloves/pants/shoes)
    const defaultSlots = [
      { slot: 0x0b, name: 'Hair',   field: 'hairId' },
      { slot: 0x0c, name: 'Face',   field: 'faceId' },
      { slot: 0x0d, name: 'Jacket', field: 'jacketId' },
      { slot: 0x0e, name: 'Gloves', field: 'glovesId' },
      { slot: 0x0f, name: 'Pants',  field: 'pantsId' },
      { slot: 0x10, name: 'Shoes',  field: 'shoesId' },
    ];

    for (const { slot, name, field } of defaultSlots) {
      let defaultItem = null;

      const selectedTypeId = this.appearance?.[field];
      console.log(
        `[INVENTORY] Slot ${name} (0x${slot.toString(
          16
        )}), selectedTypeId=${selectedTypeId}`
      );

      // 1) Try to use the GUI-selected typeId first
      if (typeof selectedTypeId === 'number' && selectedTypeId > 0) {
        if (itemDB.findByTypeId) {
          defaultItem = itemDB.findByTypeId(slot, selectedTypeId);
        }

        if (!defaultItem) {
          console.warn(
            `[INVENTORY] No DB item for ${name} typeId=${selectedTypeId}, falling back to gender default`
          );
        }
      }

      // 2) Fallback to original gender-based default
      if (!defaultItem) {
        defaultItem = itemDB.findDefaultItem(slot, this.gender);
      }

      if (!defaultItem) {
        console.warn(
          `[INVENTORY] No default item for slot ${name} (0x${slot.toString(
            16
          )}), gender=${this.gender}`
        );
        continue;
      }

      const key = (slot << 16) | defaultItem.itemTypeId;
      if (this.inventory.has(key)) {
        console.log(
          `[INVENTORY] Already have item for ${name}, skipping duplicate`
        );
        continue;
      }

      console.log(
        `[INVENTORY] Equipping ${name}: cat=${defaultItem.category}, type=${defaultItem.itemTypeId}, name=${defaultItem.name}`
      );

      this.inventory.set(key, {
        uniqueId: this.getNextUniqueId(),
        slot,
        category: defaultItem.category,
        itemTypeId: defaultItem.itemTypeId,
        variantId: defaultItem.variantId ?? 0,
        typeFlag: defaultItem.typeFlag || 0,
        quantity: 1,
        equipped: 1,
        duration: 10000,
      });
    }

    // NEW: Accessories based on appearance.*Id fields
    const accessorySlots = [
      { slot: 0x1F, name: 'Bracelet',      field: 'braceletId' },
      { slot: 0x20, name: 'Bag',           field: 'bagId' },
      { slot: 0x21, name: 'Glasses',       field: 'glassesId' },
      { slot: 0x22, name: 'Earring',       field: 'earringId' },
      // 0x23 = Particle (can add later)
      { slot: 0x24, name: 'Title',         field: 'titleId' },
      { slot: 0x25, name: 'Pet',           field: 'petId' },
      { slot: 0x26, name: 'NicknameColor', field: 'nicknameColorId' },
      { slot: 0x27, name: 'ChatColor',     field: 'chatColorId' },
      { slot: 0x28, name: 'SetItem',       field: 'setItemId' },
    ];

    for (const { slot, name, field } of accessorySlots) {
      // 1) pick the typeId from appearance (GUI) *or* a known fallback
      let selectedTypeId = this.appearance?.[field];

      // Hard fallback for nickname/chat color so we are sure something is equipped
      if (name === 'NicknameColor' && (!selectedTypeId || selectedTypeId <= 0)) {
        selectedTypeId = 10001; // the one from your JSON
      }
      if (name === 'ChatColor' && (!selectedTypeId || selectedTypeId <= 0)) {
        selectedTypeId = 10001; // the one from your JSON
      }

      console.log(
        `[INVENTORY] Accessory ${name} (0x${slot.toString(
          16
        )}), selectedTypeId=${selectedTypeId}`
      );

      if (typeof selectedTypeId !== 'number' || selectedTypeId <= 0) {
        continue; // nothing chosen and no fallback
      }

      let dbItem = null;

      if (itemDB.findByTypeId) {
        dbItem = itemDB.findByTypeId(slot, selectedTypeId);
      } else if (itemDB.get) {
        // try variant 1 by default, matches your JSON
        dbItem = itemDB.get(slot, selectedTypeId, 1);
      }

      if (!dbItem) {
        console.warn(
          `[INVENTORY] No DB item for ${name} typeId=${selectedTypeId} (slot 0x${slot.toString(
            16
          )})`
        );
        continue;
      }

      const key = (slot << 16) | dbItem.itemTypeId;

      // If we already have this item, just mark it equipped
      if (this.inventory.has(key)) {
        const existing = this.inventory.get(key);
        existing.equipped = 1;
        console.log(
          `[INVENTORY] Equipping existing ${name}: cat=${existing.category}, type=${existing.itemTypeId}`
        );
        continue;
      }

      console.log(
        `[INVENTORY] Adding + equipping ${name}: cat=${dbItem.category}, type=${dbItem.itemTypeId}, var=${dbItem.variantId}, name=${dbItem.name}`
      );

      this.inventory.set(key, {
        uniqueId: this.getNextUniqueId(),
        slot,
        category: dbItem.category,
        itemTypeId: dbItem.itemTypeId,
        variantId: dbItem.variantId ?? 1,
        typeFlag: dbItem.typeFlag || 0,
        quantity: 1,
        equipped: 1,
        duration: 10000,
      });
    }

    // Starter items (existing behaviour)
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
