module.exports = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/truyen-tranh',
  JWT_SECRET: process.env.JWT_SECRET || 'your_jwt_secret_key_here_make_it_very_long_and_secure_truyen_tranh_2024',
  NODE_ENV: process.env.NODE_ENV || 'development'
};

