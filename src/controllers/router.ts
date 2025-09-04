import Router from 'koa-router'
import z from 'zod'
import { banUser, getAllUsers, getUserByEmail, registerUser } from './user'
import { clearSession, isAuth, saveSession } from './auth'
import bcrypt from 'bcrypt'
import { Role } from '../generated/prisma/enums'

const router = new Router()

const curDate = new Date()

const RegisterSchema = z.object({
	email: z.email(),
	pass: z.string().min(6).max(32),
	birthday: z.coerce
		.date()
		.min(new Date(curDate.getFullYear() - 100, 0))
		.max(curDate),
	firstName: z.string().min(2).max(64),
	surname: z.string().min(2).max(64),
	patronymic: z.string().min(2).max(64).nullable().default(null),
})

const AuthSchema = z.object({
	email: z.email(),
	pass: z.string().min(6).max(32),
})

router.get('/register', async (ctx) => {
	const parsed = z.safeParse(RegisterSchema, ctx.query)
	if (!parsed.success) {
		return ctx.throw(400, parsed.error.message)
	}

	if (await getUserByEmail(parsed.data.email)) {
		return ctx.throw(400, 'This email already registered!')
	}

	const passwordHash = await bcrypt.hash(parsed.data.pass, 10)

	registerUser({
		passwordHash,
		isActive: true,
		role: Role.USER,
		email: parsed.data.email,
		birthday: parsed.data.birthday,
		firstName: parsed.data.firstName,
		surname: parsed.data.surname,
		patronymic: parsed.data.patronymic,
	})

	saveSession(parsed.data.email, ctx)

	ctx.status = 200
	ctx.body = 'You successfully registered!'
})
router.redirect('/sign-up', '/register')

router.get('/login', async (ctx) => {
	const email = await isAuth(ctx)
	if (email) {
		const user = await getUserByEmail(email)
		if (user) {
			ctx.status = 200
			ctx.body = `You auto-logged in as ${user.email} ${
				!user.isActive ? '(Banned)' : ''
			}`
			return
		}
	}

	const parsed = z.safeParse(AuthSchema, ctx.query)
	if (!parsed.success) {
		return ctx.throw(400, parsed.error.message)
	}

	const user = await getUserByEmail(parsed.data.email)
	if (!user) {
		return ctx.throw(400, 'Incorrect email or password!')
	}

	if (!(await bcrypt.compare(parsed.data.pass, user.passwordHash))) {
		return ctx.throw(400, 'Incorrect email or password!')
	}

	saveSession(user.email, ctx)

	ctx.status = 200
	ctx.body = `You auto-logged in as ${user.email} ${
		!user.isActive ? '(Banned)' : ''
	}`
})

router.get('/logout', async (ctx) => {
	const email = await isAuth(ctx)
	if (!email) {
		return ctx.throw(400, 'You are not logged!')
	}

	clearSession(ctx)

	ctx.status = 200
	ctx.body = 'You successfully logged out!'
})

router.get('/users/all', async (ctx) => {
	const email = await isAuth(ctx)
	if (!email) {
		return ctx.throw(401, 'You need to log in at first!')
	}

	const user = await getUserByEmail(email)
	if (!user) {
		return ctx.throw(401, 'You need to log in at first!')
	}

	console.log(user.isActive, user.email)
	if (!user.isActive || user.role != Role.ADMIN) {
		return ctx.throw(403)
	}

	const users = await getAllUsers()

	ctx.status = 200
	ctx.body = users
})

router.get('/users/:email', async (ctx) => {
	const queriedEmail = z.email().safeParse(ctx.params.email)
	if (!queriedEmail.success) {
		return ctx.throw(400, queriedEmail.error)
	}

	const email = await isAuth(ctx)
	if (!email) {
		return ctx.throw(401, 'You need to log in at first!')
	}

	const user = await getUserByEmail(email)
	if (!user) {
		return ctx.throw(401, 'You need to log in at first!')
	}

	if (!user.isActive) {
		return ctx.throw(
			403,
			'You will not be able to use this service because you are banned!'
		)
	}

	if (user.role != Role.ADMIN && queriedEmail.data != email) {
		return ctx.throw(403, 'You can see only your data!')
	}

	const foundUser = await getUserByEmail(queriedEmail.data)
	if (!foundUser) {
		return ctx.throw(404, 'Client not found!')
	}

	ctx.status = 200
	ctx.body = foundUser
})

router.get('/ban/:email', async (ctx) => {
	const queriedEmail = z.email().safeParse(ctx.params.email)
	if (!queriedEmail.success) {
		return ctx.throw(400, queriedEmail.error)
	}

	const email = await isAuth(ctx)
	if (!email) {
		return ctx.throw(401, 'You need to log in at first!')
	}

	const user = await getUserByEmail(email)
	if (!user) {
		return ctx.throw(401, 'You need to log in at first!')
	}

	if (!user.isActive) {
		return ctx.throw(
			403,
			'You will not be able to use this service because you are banned!'
		)
	}

	if (user.role != Role.ADMIN && queriedEmail.data != user.email) {
		return ctx.throw(403)
	}

	const targetClient = await getUserByEmail(queriedEmail.data)
	if (!targetClient) {
		return ctx.throw(404, 'Client with this email not found!')
	}

	if (!targetClient.isActive) {
		return ctx.throw(400, 'Client already banned!')
	}

	await banUser(targetClient.id)

	ctx.status = 200
	ctx.body = `You successfully banned the ${user.email} (${user.id})`
})

export default router
