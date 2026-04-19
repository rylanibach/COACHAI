"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onNewAppointment = exports.onNewCoachRequest = exports.onNewMessage = void 0;
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const firestore_2 = require("firebase-functions/v2/firestore");
const expo_server_sdk_1 = require("expo-server-sdk");
// ─── Init ─────────────────────────────────────────────────────────────────────
(0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)();
const expo = new expo_server_sdk_1.Expo();
// ─── Shared push helper ───────────────────────────────────────────────────────
async function sendExpoPush(token, title, body, data) {
    if (!expo_server_sdk_1.Expo.isExpoPushToken(token)) {
        console.warn(`Invalid Expo push token: ${token}`);
        return;
    }
    const message = {
        to: token,
        title,
        body,
        data,
        sound: 'default',
        badge: 1,
    };
    try {
        const tickets = await expo.sendPushNotificationsAsync([message]);
        for (const ticket of tickets) {
            if (ticket.status === 'error') {
                console.error('Push ticket error:', ticket.message, ticket.details);
            }
        }
    }
    catch (err) {
        // Never throw — a failed push should not break the triggering write
        console.error('sendExpoPush failed:', err);
    }
}
// ─── Trigger 1: New message ───────────────────────────────────────────────────
// conversations/{convId}/messages/{msgId}
exports.onNewMessage = (0, firestore_2.onDocumentCreated)('conversations/{convId}/messages/{msgId}', async (event) => {
    var _a, _b;
    const data = (_a = event.data) === null || _a === void 0 ? void 0 : _a.data();
    if (!data)
        return;
    const { senderId, text, senderName } = data;
    const convId = event.params.convId;
    // Get the conversation to find the other participant
    const convSnap = await db.doc(`conversations/${convId}`).get();
    if (!convSnap.exists)
        return;
    const conv = convSnap.data();
    const recipientId = senderId === conv.coachId ? conv.athleteId : conv.coachId;
    if (!recipientId)
        return;
    // Get recipient's push token and preferences
    const recipientSnap = await db.doc(`users/${recipientId}`).get();
    if (!recipientSnap.exists)
        return;
    const recipient = recipientSnap.data();
    if (!recipient.pushToken)
        return;
    if (((_b = recipient.notificationPrefs) === null || _b === void 0 ? void 0 : _b.new_message) === false)
        return;
    const preview = (text !== null && text !== void 0 ? text : '').slice(0, 100);
    await sendExpoPush(recipient.pushToken, senderName !== null && senderName !== void 0 ? senderName : 'New message', preview || '📨 Sent you a message', { type: 'message', conversationId: convId });
});
// ─── Trigger 2: New coach request ─────────────────────────────────────────────
// coachRequests/{requestId}
exports.onNewCoachRequest = (0, firestore_2.onDocumentCreated)('coachRequests/{requestId}', async (event) => {
    var _a, _b;
    const data = (_a = event.data) === null || _a === void 0 ? void 0 : _a.data();
    if (!data)
        return;
    const { coachId, athleteName } = data;
    if (!coachId)
        return;
    const coachSnap = await db.doc(`users/${coachId}`).get();
    if (!coachSnap.exists)
        return;
    const coach = coachSnap.data();
    if (!coach.pushToken)
        return;
    if (((_b = coach.notificationPrefs) === null || _b === void 0 ? void 0 : _b.request) === false)
        return;
    await sendExpoPush(coach.pushToken, '🤝 New Connection Request', `${athleteName} wants to work with you`, { type: 'coach_request' });
});
// ─── Trigger 3: New appointment ───────────────────────────────────────────────
// appointments/{apptId}
exports.onNewAppointment = (0, firestore_2.onDocumentCreated)('appointments/{apptId}', async (event) => {
    var _a, _b;
    const data = (_a = event.data) === null || _a === void 0 ? void 0 : _a.data();
    if (!data)
        return;
    const { athleteId, title, date } = data;
    // Skip manually-added clients who have no app account
    if (!athleteId)
        return;
    const athleteSnap = await db.doc(`users/${athleteId}`).get();
    if (!athleteSnap.exists)
        return;
    const athlete = athleteSnap.data();
    if (!athlete.pushToken)
        return;
    if (((_b = athlete.notificationPrefs) === null || _b === void 0 ? void 0 : _b.appointment) === false)
        return;
    const formattedDate = date
        ? date.toDate().toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
        })
        : '';
    const bodyText = formattedDate
        ? `${title} — ${formattedDate}`
        : title;
    await sendExpoPush(athlete.pushToken, '📅 New Appointment', bodyText, { type: 'appointment' });
});
//# sourceMappingURL=index.js.map