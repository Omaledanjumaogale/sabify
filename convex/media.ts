import { v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';

/* ================================================================== */
/* Media registry (doc 5 guardrail): Convex keeps pointers only.        */
/* Every file's bytes live in Cloudflare R2, uploaded via the presign   */
/* endpoint in functions/api/media/presign.ts. This module records      */
/* metadata + status so the app can track pending/ready uploads without */
/* ever storing a byte payload in Convex.                               */
/* ================================================================== */

export const createUploadRecord = mutation({
	args: {
		userId: v.id('users'),
		kind: v.union(v.literal('ebook'), v.literal('image'), v.literal('audio'), v.literal('export')),
		r2Key: v.string(),
		fileName: v.string(),
		contentType: v.string(),
		bytes: v.number()
	},
	returns: v.id('mediaFiles'),
	handler: async (ctx, args) => {
		const user = await ctx.db.get(args.userId);
		if (!user) throw new Error('User not found');
		return ctx.db.insert('mediaFiles', {
			ownerId: user._id,
			kind: args.kind,
			storage: 'r2',
			r2Key: args.r2Key,
			fileName: args.fileName,
			contentType: args.contentType,
			bytes: args.bytes,
			status: 'pending-upload',
			createdAt: Date.now()
		});
	}
});

/** Called after the R2 PUT succeeds (or fails) to flip the pointer's status. */
export const markUploadStatus = mutation({
	args: { userId: v.id('users'), mediaId: v.id('mediaFiles'), ready: v.boolean() },
	returns: v.null(),
	handler: async (ctx, { userId, mediaId, ready }) => {
		const record = await ctx.db.get(mediaId);
		if (!record) throw new Error('Not found.');
		if (record.ownerId !== userId) throw new Error('Not allowed.');
		await ctx.db.patch(mediaId, { status: ready ? 'ready' : 'pending-upload' });
		return null;
	}
});

/** Central-platform hook (doc 5): e-book finalisation flips a pointer to ready. */
export const finalizeEbook = internalMutation({
	args: { r2Key: v.string(), bytes: v.number() },
	returns: v.null(),
	handler: async (ctx, { r2Key, bytes }) => {
		const record = await ctx.db
			.query('mediaFiles')
			.withIndex('by_r2_key', (q) => q.eq('r2Key', r2Key))
			.unique();
		if (!record) throw new Error(`No media pointer for R2 key ${r2Key}`);
		await ctx.db.patch(record._id, { status: 'ready', bytes });
		return null;
	}
});

export const listForUser = query({
	args: { kind: v.optional(v.union(v.literal('ebook'), v.literal('image'), v.literal('audio'), v.literal('export'))) },
	returns: v.array(
		v.object({
			_id: v.id('mediaFiles'),
			kind: v.string(),
			r2Key: v.string(),
			fileName: v.string(),
			contentType: v.string(),
			bytes: v.number(),
			status: v.string(),
			createdAt: v.number()
		})
	),
	handler: async (ctx, args) => {
		const owner = await ctx.db.get(args.userId);
		if (!owner) return [];
		const rows = await ctx.db
			.query('mediaFiles')
			.withIndex('by_owner', (q) => q.eq('ownerId', args.userId))
			.order('desc')
			.take(100);
		return rows
			.filter((r) => !args.kind || r.kind === args.kind)
			.map(({ _id, kind, r2Key, fileName, contentType, bytes, status, createdAt }) => ({
				_id,
				kind,
				r2Key,
				fileName,
				contentType,
				bytes,
				status,
				createdAt
			}));
	}
});
