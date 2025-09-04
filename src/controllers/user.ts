import type { User } from '../generated/prisma/client'
import type { UserUncheckedCreateInput } from '../generated/prisma/models'
import prisma from './prisma'

export const getUserByEmail = async (email: string): Promise<User | null> => {
	return prisma.user.findUnique({ where: { email } })
}

export const getAllUsers = async (): Promise<User[]> => {
	return prisma.user.findMany()
}

export const registerUser = async (user: UserUncheckedCreateInput) => {
	await prisma.user.create({ data: user })
}

export const banUser = async (id: string) => {
	return prisma.user.update({ where: { id }, data: { isActive: false } })
}
