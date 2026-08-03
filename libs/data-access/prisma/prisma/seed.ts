import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Admin123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@menu.local' },
    update: {},
    create: {
      email: 'admin@menu.local',
      fullName: 'Super Admin',
      passwordHash,
      roles: {
        create: [{ role: Role.SUPER_ADMIN }],
      },
    },
  });

  const restaurant = await prisma.restaurant.upsert({
    where: { slug: 'demo-cafe' },
    update: {},
    create: {
      slug: 'demo-cafe',
      name: 'کافه دمو',
      localeDefault: 'fa-IR',
      themeKey: 'classic',
      brandColors: {
        primary: '#1f6f5b',
        secondary: '#c4a35a',
        accent: '#e07a3d',
      },
    },
  });

  await prisma.userRestaurantRole.upsert({
    where: {
      userId_restaurantId_role: {
        userId: admin.id,
        restaurantId: restaurant.id,
        role: Role.RESTAURANT_ADMIN,
      },
    },
    update: {},
    create: {
      userId: admin.id,
      restaurantId: restaurant.id,
      role: Role.RESTAURANT_ADMIN,
    },
  });

  const existingCategory = await prisma.category.findFirst({
    where: { restaurantId: restaurant.id },
  });

  if (!existingCategory) {
    const drinks = await prisma.category.create({
      data: {
        restaurantId: restaurant.id,
        sortOrder: 1,
        translations: {
          create: [
            { locale: 'fa-IR', name: 'نوشیدنی‌ها' },
            { locale: 'en-US', name: 'Drinks' },
          ],
        },
      },
    });

    const foods = await prisma.category.create({
      data: {
        restaurantId: restaurant.id,
        sortOrder: 2,
        translations: {
          create: [
            { locale: 'fa-IR', name: 'غذاها' },
            { locale: 'en-US', name: 'Foods' },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: drinks.id,
        price: 85000,
        sortOrder: 1,
        translations: {
          create: [
            {
              locale: 'fa-IR',
              name: 'لاته',
              description: 'اسپرسو با شیر بخار‌داده',
            },
            {
              locale: 'en-US',
              name: 'Latte',
              description: 'Espresso with steamed milk',
            },
          ],
        },
        variants: {
          create: [
            { name: 'Regular', priceDelta: 0, sortOrder: 1 },
            { name: 'Large', priceDelta: 15000, sortOrder: 2 },
          ],
        },
        optionGroups: {
          create: [
            {
              name: 'Extras',
              minSelect: 0,
              maxSelect: 2,
              sortOrder: 1,
              options: {
                create: [
                  { name: 'Extra shot', priceDelta: 20000, sortOrder: 1 },
                  { name: 'Oat milk', priceDelta: 15000, sortOrder: 2 },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: foods.id,
        price: 220000,
        sortOrder: 1,
        translations: {
          create: [
            {
              locale: 'fa-IR',
              name: 'پاستا آلفردو',
              description: 'سس خامه‌ای با قارچ',
            },
            {
              locale: 'en-US',
              name: 'Alfredo Pasta',
              description: 'Creamy sauce with mushroom',
            },
          ],
        },
      },
    });
  }

  await prisma.table.upsert({
    where: {
      restaurantId_code: {
        restaurantId: restaurant.id,
        code: 'T1',
      },
    },
    update: {},
    create: {
      restaurantId: restaurant.id,
      code: 'T1',
      label: 'میز ۱',
    },
  });

  await prisma.table.upsert({
    where: {
      restaurantId_code: {
        restaurantId: restaurant.id,
        code: 'T2',
      },
    },
    update: {},
    create: {
      restaurantId: restaurant.id,
      code: 'T2',
      label: 'میز ۲',
    },
  });

  console.log('Seed completed.');
  console.log('Admin: admin@menu.local / Admin123!');
  console.log('Restaurant slug: demo-cafe');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
