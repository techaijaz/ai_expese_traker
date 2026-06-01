import model from './src/model/adminModel.js';
model.getUsers({}).then(console.log).catch(console.error);
