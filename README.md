# QMS API

A **Node.js + TypeScript service** for the **Quality Management System (QMS)**.  
It provides API endpoints, handles data processing, and stores data in **MongoDB**.

---

## 🚀 Features

- 📡 Provides RESTful APIs via Express  
- 🗄️ Stores and retrieves data from **MongoDB**  
- ⚡ Uses Redis for caching or pub/sub (if applicable)  
- 🔐 Manages secrets securely with **Google Secret Manager**  
- 🛠️ Built with TypeScript and modern Node.js tooling  

---

## 📦 Tech Stack

- **Node.js** (v22+ recommended)  
- **TypeScript**  
- **Express**  
- **MongoDB** (`mongoose` or native driver)  
- **Redis** (`redis`)  
- **Google Secret Manager** (`@google-cloud/secret-manager`)  
- **dotenv** (for environment configuration)

---

## 🛠️ Setup

```bash
# 1. Install dependencies
npm install

# 2. Build the TypeScript code
npm run build

# 3. Start in development mode (hot reload via nodemon)
npm run dev

# 4. Start in production mode
npm start
```
---

## 📄 License

This project is **proprietary and intended for internal use only**.