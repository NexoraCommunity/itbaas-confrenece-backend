
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findUnique({
    where: { email: 'admin@itbaas.ac.id' },
  });

  if (!admin) {
    console.error('Admin user not found. Run create-admin.ts first.');
    return;
  }

  const event = await prisma.event.create({
    data: {
      title: 'ITBAAS Conference 2025',
      slug: 'itbaas-conf-2025',
      description: 'Join us for the biggest tech and business conference in Central Java.',
      shortDesc: 'The premier conference for technology and business innovation.',
      startDate: new Date('2025-08-15T09:00:00Z'),
      endDate: new Date('2025-08-16T17:00:00Z'),
      location: 'ITBAAS Campus, Sukoharjo',
      venue: 'Main Auditorium',
      isPublished: true,
      organizerId: admin.id,
      landingConfig: {
        theme: {
          primaryColor: '#4f46e5', // Indigo-600
        },
        sections: {
          hero: { title: 'Innovate Together' },
          speakers: { show: true },
          agenda: { show: true },
        }
      } as any,
      bannerImage: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=2000&q=80',
    },
  });

  console.log('Event created:', event);
  
  // Create a session
  await prisma.session.create({
    data: {
      title: 'Keynote: The Future of AI',
      description: 'Exploring generative AI trends.',
      startTime: new Date('2025-08-15T10:00:00Z'),
      endTime: new Date('2025-08-15T11:00:00Z'),
      eventId: event.id,
      speaker: 'Dr. John Doe',
      speakerBio: 'AI Researcher at Tech Corp',
    }
  });

   // Create a Ticket Type
   await prisma.ticketType.create({
    data: {
        name: 'Early Bird',
        price: 50000,
        quota: 100,
        type: 'PAID',
        eventId: event.id
    }
   });

   console.log('Session and Ticket created');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
