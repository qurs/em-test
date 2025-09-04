import type { Context } from 'koa'
import jwt from 'jsonwebtoken'

export const saveSession = async (email: string, ctx: Context) => {
	const token = jwt.sign({ email }, process.env.JWT_SECRET_KEY || '', {
		expiresIn: '2H',
	})

	ctx.cookies.set('token', token, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'strict',
		maxAge: 2 * 60 * 60 * 1000,
	})
}

export const clearSession = async (ctx: Context) => {
	ctx.cookies.set('token', null)
}

export const isAuth = async (ctx: Context): Promise<string | undefined> => {
	const token = ctx.cookies.get('token')
	if (!token) return

	try {
		const payload = await jwt.verify(
			token,
			process.env.JWT_SECRET_KEY || ''
		)

		if (typeof payload === 'string') {
			return payload
		} else {
			return payload.email
		}
		// eslint-disable-next-line @typescript-eslint/no-unused-vars
	} catch (e) {
		return
	}
}
