(function () {
  'use strict';
  class PlatformAdapter {
    constructor(manager) { this.manager = manager; }
    connect() { return false; } // Override in a future platform integration.
    disconnect() {}
    receive(type, payload) {
      const allowed = ['viewer_join', 'viewer_leave', 'chat_message', 'follow', 'subscription', 'membership', 'donation', 'raid', 'channel_points', 'custom_event'];
      if (!allowed.includes(type) || !payload || typeof payload !== 'object') return false;
      const m = this.manager, name = MascotUtils.username(payload.username);
      m.emit(type, payload);
      if (type === 'viewer_join') return !!m.spawn(name, payload.options);
      if (type === 'viewer_leave') return m.remove(name);
      if (type === 'chat_message') {
        if (typeof payload.message !== 'string' || !name) return false;
        if (!m.get(name)) m.spawn(name);
        if (payload.message.trim().startsWith('!')) return this.command(name, payload.message);
        return m.say(name, payload.message);
      }
      if (['follow', 'subscription', 'membership', 'donation'].includes(type)) { if (!m.get(name)) m.spawn(name); if (m.get(name)) { m.laugh(name); m.burst(m.get(name)); } return !!m.get(name); }
      if (type === 'raid') return m.triggerEvent('celebration');
      if (type === 'custom_event') return m.triggerEvent(payload.eventName, payload.options);
      if (type === 'channel_points') return this.command(name, payload.command || '');
      return true;
    }
    command(username, text) {
      if (typeof text !== 'string') return false;
      const [command, arg] = text.trim().split(/\s+/);
      if (command === '!color') return this.manager.setColor(username, arg);
      if (command === '!angry') return this.manager.emote(username, 'angry');
      const method = { '!jump': 'jump', '!sit': 'sit', '!sleep': 'sleep', '!dance': 'dance', '!run': 'run', '!fly': 'fly', '!laugh': 'laugh', '!walk': 'walk', '!wake': 'wake' }[command];
      return method ? this.manager[method](username) : false;
    }
  }
  window.PlatformAdapter = PlatformAdapter;
}());
