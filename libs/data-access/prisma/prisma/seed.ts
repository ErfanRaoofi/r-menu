import { CategoryGroup, PrismaClient, Role } from '@prisma/client';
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
      themeKey: 'one',
      slogan: 'طعم تازه، مهمان‌نوازی گرم',
      phoneNumbers: ['02191000000'],
      mobileNumbers: ['09120000000'],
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
        menuGroup: CategoryGroup.CAFE,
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
        menuGroup: CategoryGroup.RESTAURANT,
        sortOrder: 1,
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

  const allRoles = [Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF];
  const adminAndRestaurant = [Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN];
  const superOnly = [Role.SUPER_ADMIN];

  const navMenus: Array<{
    key: string;
    title: string;
    route: string;
    icon: string;
    sortOrder: number;
    roles: Role[];
  }> = [
    {
      key: 'dashboard',
      title: 'خانه',
      route: '/dashboard',
      icon: 'fa-regular fa-house',
      sortOrder: 0,
      roles: allRoles,
    },
    {
      key: 'menu',
      title: 'منو',
      route: '/menu',
      icon: 'fa-regular fa-utensils',
      sortOrder: 10,
      roles: allRoles,
    },
    {
      key: 'restaurants',
      title: 'رستوران‌ها',
      route: '/restaurants',
      icon: 'fa-regular fa-store',
      sortOrder: 20,
      roles: adminAndRestaurant,
    },
    {
      key: 'users',
      title: 'کاربران',
      route: '/users',
      icon: 'fa-regular fa-users',
      sortOrder: 30,
      roles: adminAndRestaurant,
    },
    {
      key: 'categories',
      title: 'دسته‌بندی‌ها',
      route: '/categories',
      icon: 'fa-regular fa-layer-group',
      sortOrder: 40,
      roles: allRoles,
    },
    {
      key: 'orders',
      title: 'سفارش‌ها',
      route: '/orders',
      icon: 'fa-regular fa-receipt',
      sortOrder: 50,
      roles: allRoles,
    },
    {
      key: 'tables',
      title: 'میزها',
      route: '/tables',
      icon: 'fa-solid fa-chair',
      sortOrder: 55,
      roles: adminAndRestaurant,
    },
    {
      key: 'calls',
      title: 'کال‌ها',
      route: '/calls',
      icon: 'fa-regular fa-bell',
      sortOrder: 60,
      roles: allRoles,
    },
    {
      key: 'nav-menus',
      title: 'مدیریت منوها',
      route: '/nav-menus',
      icon: 'fa-regular fa-bars',
      sortOrder: 100,
      roles: superOnly,
    },
  ];

  for (const item of navMenus) {
    await prisma.adminNavMenu.upsert({
      where: { key: item.key },
      update: {
        title: item.title,
        route: item.route,
        icon: item.icon,
        sortOrder: item.sortOrder,
        isActive: true,
        roles: {
          deleteMany: {},
          create: item.roles.map((role) => ({ role })),
        },
      },
      create: {
        key: item.key,
        title: item.title,
        route: item.route,
        icon: item.icon,
        sortOrder: item.sortOrder,
        isActive: true,
        roles: {
          create: item.roles.map((role) => ({ role })),
        },
      },
    });
  }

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
