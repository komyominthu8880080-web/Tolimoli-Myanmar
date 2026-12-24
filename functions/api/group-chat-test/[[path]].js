import {groupChatTestHttp} from '../../../server/group-chat-test-http.mjs';
export const onRequest=context=>groupChatTestHttp(context);
