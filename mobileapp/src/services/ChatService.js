import api from '../api/httpClient';

const ChatService = {
  sendMessage: async (message, history = []) => {
    return api.post('/chat', { message, history });
  },
};

export default ChatService;
