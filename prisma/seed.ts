import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding database...');

    // Create password hash
    const password = await bcrypt.hash('password123', 10);

    // Create Users (all roles)
    const admin = await prisma.user.upsert({
        where: { email: 'admin@itbaas.ac.id' },
        update: {},
        create: {
            email: 'admin@itbaas.ac.id',
            password,
            name: 'Admin ITBAAS',
            role: 'ADMIN',
            isVerified: true,
        },
    });
    console.log('✅ Created Admin:', admin.email);

    const organizer = await prisma.user.upsert({
        where: { email: 'organizer@itbaas.ac.id' },
        update: {},
        create: {
            email: 'organizer@itbaas.ac.id',
            password,
            name: 'Event Organizer',
            role: 'ORGANIZER',
            isVerified: true,
        },
    });
    console.log('✅ Created Organizer:', organizer.email);

    const attendee = await prisma.user.upsert({
        where: { email: 'attendee@example.com' },
        update: {},
        create: {
            email: 'attendee@example.com',
            password,
            name: 'John Attendee',
            role: 'ATTENDEE',
            isVerified: true,
        },
    });
    console.log('✅ Created Attendee:', attendee.email);

    // Create Event 1: International Conference
    const event1 = await prisma.event.upsert({
        where: { slug: 'icteb-2025' },
        update: {},
        create: {
            title: 'International Conference on Technology & Business 2025',
            slug: 'icteb-2025',
            description: 'Join us for the premier international conference on technology and business innovation. This event brings together researchers, practitioners, and industry leaders.',
            shortDesc: 'Premier conference on technology and business innovation.',
            venue: 'ITBAAS Convention Hall',
            address: 'Jl. Slamet Riyadi No. 1, Sukoharjo, Central Java',
            startDate: new Date('2025-11-15'),
            endDate: new Date('2025-11-17'),
            isPublished: true,
            organizerId: organizer.id,
            ticketTypes: {
                create: [
                    { name: 'Free Pass', description: 'Basic access to all sessions', price: 0, quota: 500, type: 'FREE' },
                    { name: 'Standard', description: 'Full access with lunch', price: 250000, quota: 200, type: 'PAID' },
                    { name: 'VIP', description: 'Priority seating, workshop access, dinner', price: 500000, quota: 50, type: 'VIP' },
                ],
            },
            stages: {
                create: [
                    { name: 'Main Hall' },
                    { name: 'Workshop Room A' },
                ],
            },
        },
    });
    console.log('✅ Created Event:', event1.title);

    // Create Event 2: Tech Workshop
    const event2 = await prisma.event.upsert({
        where: { slug: 'ai-workshop-2025' },
        update: {},
        create: {
            title: 'AI & Machine Learning Workshop 2025',
            slug: 'ai-workshop-2025',
            description: 'Hands-on workshop covering the latest in AI and Machine Learning. Perfect for beginners and intermediate practitioners.',
            shortDesc: 'Hands-on AI/ML workshop for all levels.',
            venue: 'ITBAAS Computer Lab',
            address: 'Jl. Slamet Riyadi No. 1, Sukoharjo, Central Java',
            startDate: new Date('2025-12-05'),
            endDate: new Date('2025-12-06'),
            isPublished: true,
            organizerId: organizer.id,
            ticketTypes: {
                create: [
                    { name: 'Early Bird', description: 'Early registration discount', price: 150000, quota: 100, type: 'PAID' },
                    { name: 'Regular', description: 'Standard registration', price: 200000, quota: 100, type: 'PAID' },
                ],
            },
        },
    });
    console.log('✅ Created Event:', event2.title);

    console.log('');
    console.log('🎉 Seeding completed!');
    console.log('');
    console.log('📧 Login credentials (password: password123):');
    console.log('   Admin:     admin@itbaas.ac.id');
    console.log('   Organizer: organizer@itbaas.ac.id');
    console.log('   Attendee:  attendee@example.com');
}

main()
    .catch((e) => {
        console.error('❌ Seeding failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
