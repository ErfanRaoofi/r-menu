-- CreateTable
CREATE TABLE "AdminNavMenu" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminNavMenu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminNavMenuRole" (
    "id" TEXT NOT NULL,
    "menuId" TEXT NOT NULL,
    "role" "Role" NOT NULL,

    CONSTRAINT "AdminNavMenuRole_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminNavMenu_key_key" ON "AdminNavMenu"("key");

-- CreateIndex
CREATE INDEX "AdminNavMenuRole_role_idx" ON "AdminNavMenuRole"("role");

-- CreateIndex
CREATE UNIQUE INDEX "AdminNavMenuRole_menuId_role_key" ON "AdminNavMenuRole"("menuId", "role");

-- AddForeignKey
ALTER TABLE "AdminNavMenuRole" ADD CONSTRAINT "AdminNavMenuRole_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "AdminNavMenu"("id") ON DELETE CASCADE ON UPDATE CASCADE;
