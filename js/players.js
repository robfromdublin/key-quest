// Profiles live only in this browser. The one below is made up and is the only one in the code.

const KEY = 'key-quest-players';
const TEST_PLAYER = { id: 'test', name: 'Test Player', help: 'all', stars: { 'hot-cross-buns': 3, 'mary-lamb': 2 } };
export const HELP_LEVELS = ['all', 'stuck', 'none'];

export class Players {
  constructor(storage) {
    this.storage = storage;
    this.saved = true;
    let data = null;
    try {
      data = JSON.parse(storage.getItem(KEY));
    } catch { /* unreadable or blocked storage: start fresh */ }
    this.list = Array.isArray(data?.list) && data.list.length ? data.list : [structuredClone(TEST_PLAYER)];
    this.currentId = data?.currentId;
  }

  get current() {
    return this.list.find((p) => p.id === this.currentId) ?? this.list[0];
  }

  choose(id) {
    this.currentId = id;
    this.#save();
  }

  add(name) {
    const clean = name.trim().slice(0, 20);
    if (!clean) return null;
    const player = { id: `p${Date.now().toString(36)}${this.list.length}`, name: clean, help: 'all', stars: {} };
    this.list.push(player);
    this.choose(player.id);
    return player;
  }

  remove(id) {
    if (id === TEST_PLAYER.id) return;
    this.list = this.list.filter((p) => p.id !== id);
    this.#save();
  }

  setHelp(help) {
    this.current.help = help;
    this.#save();
  }

  /** Keeps the best score. Returns true when it is a new best. */
  award(songId, stars) {
    const best = this.current.stars[songId] ?? 0;
    if (stars <= best) return false;
    this.current.stars[songId] = stars;
    this.#save();
    return true;
  }

  get total() {
    return Object.values(this.current.stars).reduce((a, b) => a + b, 0);
  }

  #save() {
    try {
      this.storage.setItem(KEY, JSON.stringify({ list: this.list, currentId: this.currentId }));
      this.saved = true;
    } catch {
      this.saved = false;
    }
  }
}
