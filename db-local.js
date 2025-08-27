// Đơn giản hóa database cho demo
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'data.json');

// Tạo database mặc định
if (!fs.existsSync(dbPath)) {
  const defaultData = {
    users: [],
    stories: [],
    chapters: [],
    comments: [],
    reports: []
  };
  fs.writeFileSync(dbPath, JSON.stringify(defaultData, null, 2));
}

class LocalDB {
  constructor() {
    this.data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  }

  save() {
    fs.writeFileSync(dbPath, JSON.stringify(this.data, null, 2));
  }

  find(collection, query = {}) {
    return this.data[collection] || [];
  }

  findOne(collection, query = {}) {
    const items = this.data[collection] || [];
    return items.find(item => {
      return Object.keys(query).every(key => item[key] === query[key]);
    });
  }

  create(collection, item) {
    if (!this.data[collection]) this.data[collection] = [];
    const newItem = { 
      ...item, 
      _id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.data[collection].push(newItem);
    this.save();
    return newItem;
  }

  update(collection, id, updates) {
    const items = this.data[collection] || [];
    const index = items.findIndex(item => item._id === id);
    if (index !== -1) {
      items[index] = { 
        ...items[index], 
        ...updates, 
        updatedAt: new Date().toISOString() 
      };
      this.save();
      return items[index];
    }
    return null;
  }

  delete(collection, id) {
    const items = this.data[collection] || [];
    const index = items.findIndex(item => item._id === id);
    if (index !== -1) {
      const deleted = items.splice(index, 1)[0];
      this.save();
      return deleted;
    }
    return null;
  }
}

module.exports = new LocalDB();
