// Exact boundarySchema statement list extracted from the pinned production candidate; no HTTP runtime.
import {memberEnrollmentSchema} from './member-enrollment.mjs';
import {zeroStockSchema} from './zero-stock-opening.mjs';
import {chatSchema} from './chat-schema.mjs';
import {chatMediaSchema} from './free-chat-media.mjs';
import {notificationSchema} from './notification-schema.mjs';
export const boundarySchema=[
 "CREATE TABLE bo_member_identities(uid TEXT PRIMARY KEY,member_code TEXT NOT NULL UNIQUE,verified INTEGER NOT NULL CHECK(verified IN(0,1)))",
 "CREATE TABLE bo_guest_sessions(token_hash TEXT PRIMARY KEY,uid TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL,revoked INTEGER NOT NULL CHECK(revoked IN(0,1)))",...memberEnrollmentSchema,...zeroStockSchema,...chatSchema,...chatMediaSchema,...notificationSchema
];
