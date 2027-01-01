import splitEventModel from '../model/splitEventModel.js'
import splitMemberModel from '../model/splitMemberModel.js'

/**
 * What a person may see of an event. The admin and accepted members see everything. Someone invited who has not
 * answered yet sees the event's name and their own invite (enough to accept or decline), nothing about the money.
 * Someone who declined, and a stranger, see nothing.
 * Returns { error, status } or { event, members, mine, status: 'accepted' | 'pending', isAdmin }.
 */
export const eventFor = async (eventId, userId) => {
    const event = await splitEventModel.findById(eventId)
    if (!event) return { error: 'Event not found', status: 404 }

    const members = await splitMemberModel.findByEventId(eventId)
    const mine = members.find((m) => m.user_id === userId)
    const isAdmin = event.admin === userId
    const state = isAdmin ? 'accepted' : mine?.status
    if (state !== 'accepted' && state !== 'pending') return { error: 'Not authorized to view this event', status: 403 }

    return { event, members, mine, isAdmin, status: state }
}

/** Spends as a member may see them: the account and category ids are the payer's own, so they go only to the payer (the edit form needs them). */
export const spendsFor = (viewerId, spends) =>
    spends.map(({ accountPublicId, accountName, categoryPublicId, ...spend }) =>
        spend.paid_by === viewerId ? { ...spend, accountPublicId, accountName, categoryPublicId } : spend
    )

/** Members as people may see them: no row ids or phone numbers, and the invited emails only for the admin. */
export const publicMembers = (members, viewerIsAdmin) =>
    members.map((m) => ({
        event_id: m.event_id,
        user_id: m.user_id,
        user_name: m.user_name,
        status: m.status,
        ...(viewerIsAdmin && m.invite_email ? { invite_email: m.invite_email } : {})
    }))
