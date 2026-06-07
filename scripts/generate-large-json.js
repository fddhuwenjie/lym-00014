const fs = require('fs');
const path = require('path');

function generateLargeJson(targetSizeMB = 20) {
  console.log(`Generating ${targetSizeMB}MB JSON file...`);

  const products = [];
  const users = [];
  const orders = [];
  const categories = [];

  const categoryNames = ['Electronics', 'Books', 'Clothing', 'Home', 'Sports', 'Toys', 'Food', 'Beauty'];
  const statuses = ['pending', 'shipped', 'delivered', 'cancelled', 'refunded'];
  const adjectives = ['Premium', 'Deluxe', 'Standard', 'Pro', 'Elite', 'Basic', 'Advanced', 'Ultimate'];
  const nouns = ['Widget', 'Gadget', 'Device', 'Tool', 'Kit', 'Set', 'Pack', 'Bundle'];

  for (let i = 0; i < categoryNames.length; i++) {
    categories.push({
      id: `cat_${i}`,
      name: categoryNames[i],
      description: `All ${categoryNames[i].toLowerCase()} products and accessories`,
      productCount: 0,
      metadata: {
        createdAt: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        displayOrder: i,
      },
    });
  }

  const productCount = Math.floor(targetSizeMB * 250);
  for (let i = 0; i < productCount; i++) {
    const category = categories[Math.floor(Math.random() * categories.length)];
    category.productCount++;

    const price = Math.round((Math.random() * 999 + 9.99) * 100) / 100;
    const rating = Math.round((Math.random() * 2 + 3) * 10) / 10;

    products.push({
      id: `prod_${i}`,
      sku: `SKU-${String(i).padStart(8, '0')}`,
      name: `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]} ${i}`,
      description: `This is a high-quality ${nouns[Math.floor(Math.random() * nouns.length)].toLowerCase()} designed for ${['home', 'office', 'travel', 'outdoor', 'professional'][Math.floor(Math.random() * 5)]} use. Features include ${['durability', 'efficiency', 'style', 'comfort', 'performance'][Math.floor(Math.random() * 5)]} and reliability.`,
      categoryId: category.id,
      price: price,
      currency: 'USD',
      stock: Math.floor(Math.random() * 1000),
      isActive: Math.random() > 0.1,
      rating: rating,
      reviewCount: Math.floor(Math.random() * 5000),
      weight: Math.round(Math.random() * 5000) / 100,
      dimensions: {
        length: Math.round(Math.random() * 100 * 10) / 10,
        width: Math.round(Math.random() * 50 * 10) / 10,
        height: Math.round(Math.random() * 30 * 10) / 10,
        unit: 'cm',
      },
      images: Array.from({ length: Math.floor(Math.random() * 5) + 1 }, (_, j) => ({
        id: `img_${i}_${j}`,
        url: `https://example.com/images/prod_${i}_${j}.jpg`,
        alt: `Product image ${j + 1}`,
        isPrimary: j === 0,
      })),
      tags: Array.from({ length: Math.floor(Math.random() * 5) + 1 }, () =>
        ['new', 'sale', 'featured', 'bestseller', 'limited', 'exclusive', 'eco'][Math.floor(Math.random() * 7)]
      ).filter((v, i, a) => a.indexOf(v) === i),
      specifications: {
        material: ['Plastic', 'Metal', 'Wood', 'Glass', 'Fabric'][Math.floor(Math.random() * 5)],
        color: ['Black', 'White', 'Red', 'Blue', 'Green', 'Silver', 'Gold'][Math.floor(Math.random() * 7)],
        warrantyMonths: [6, 12, 24, 36, 60][Math.floor(Math.random() * 5)],
        originCountry: ['CN', 'US', 'DE', 'JP', 'KR', 'VN'][Math.floor(Math.random() * 6)],
      },
      pricing: {
        basePrice: price,
        discount: Math.random() > 0.7 ? Math.round(Math.random() * 30 * 10) / 10 : 0,
        taxRate: 0.08,
        finalPrice: 0,
      },
      createdAt: new Date(Date.now() - Math.random() * 730 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
    });

    products[i].pricing.finalPrice = Math.round(products[i].price * (1 - products[i].pricing.discount / 100) * 1.08 * 100) / 100;
  }

  const userCount = Math.floor(targetSizeMB * 120);
  for (let i = 0; i < userCount; i++) {
    const signupDate = new Date(Date.now() - Math.random() * 730 * 24 * 60 * 60 * 1000);
    users.push({
      id: `user_${i}`,
      username: `user_${i}_${['alpha', 'beta', 'gamma', 'delta', 'epsilon'][Math.floor(Math.random() * 5)]}`,
      email: `user${i}@example.com`,
      profile: {
        firstName: ['John', 'Jane', 'Mike', 'Sarah', 'David', 'Emily', 'Chris', 'Lisa'][Math.floor(Math.random() * 8)],
        lastName: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis'][Math.floor(Math.random() * 8)],
        age: Math.floor(Math.random() * 50) + 18,
        gender: ['M', 'F', 'O'][Math.floor(Math.random() * 3)],
        avatarUrl: `https://example.com/avatars/user_${i}.png`,
        bio: `User ${i} - ${['enthusiast', 'collector', 'casual shopper', 'power user', 'new member'][Math.floor(Math.random() * 5)]}`,
      },
      address: {
        street: `${Math.floor(Math.random() * 9999) + 1} ${['Main', 'Oak', 'Pine', 'Maple', 'Cedar'][Math.floor(Math.random() * 5)]} St`,
        city: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia'][Math.floor(Math.random() * 6)],
        state: ['NY', 'CA', 'IL', 'TX', 'AZ', 'PA'][Math.floor(Math.random() * 6)],
        zipCode: String(Math.floor(Math.random() * 90000) + 10000),
        country: 'US',
      },
      preferences: {
        newsletter: Math.random() > 0.5,
        notifications: Math.random() > 0.3,
        language: ['en', 'es', 'fr', 'de', 'zh'][Math.floor(Math.random() * 5)],
        theme: ['light', 'dark', 'auto'][Math.floor(Math.random() * 3)],
      },
      stats: {
        totalOrders: Math.floor(Math.random() * 50),
        totalSpent: Math.round(Math.random() * 5000 * 100) / 100,
        loyaltyPoints: Math.floor(Math.random() * 10000),
        reviewCount: Math.floor(Math.random() * 100),
      },
      status: ['active', 'inactive', 'suspended', 'pending'][Math.floor(Math.random() * 4)],
      signupDate: signupDate.toISOString(),
      lastLogin: new Date(signupDate.getTime() + Math.random() * (Date.now() - signupDate.getTime())).toISOString(),
    });
  }

  const orderCount = Math.floor(targetSizeMB * 180);
  for (let i = 0; i < orderCount; i++) {
    const orderDate = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);
    const itemCount = Math.floor(Math.random() * 10) + 1;
    const items = [];
    let subtotal = 0;

    for (let j = 0; j < itemCount; j++) {
      const product = products[Math.floor(Math.random() * products.length)];
      const quantity = Math.floor(Math.random() * 5) + 1;
      const itemTotal = Math.round(product.price * quantity * 100) / 100;
      subtotal += itemTotal;

      items.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        price: product.price,
        quantity: quantity,
        subtotal: itemTotal,
      });
    }

    const tax = Math.round(subtotal * 0.08 * 100) / 100;
    const shipping = Math.round((Math.random() * 15 + 4.99) * 100) / 100;
    const discount = Math.random() > 0.8 ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
    const total = Math.round((subtotal + tax + shipping - discount) * 100) / 100;

    orders.push({
      id: `order_${i}`,
      orderNumber: `ORD-${String(i).padStart(10, '0')}`,
      userId: users[Math.floor(Math.random() * users.length)].id,
      status: statuses[Math.floor(Math.random() * statuses.length)],
      items: items,
      payment: {
        method: ['credit_card', 'paypal', 'apple_pay', 'google_pay', 'gift_card'][Math.floor(Math.random() * 5)],
        transactionId: `txn_${i}_${Math.random().toString(36).substring(2, 15)}`,
        amount: total,
        currency: 'USD',
        status: ['success', 'pending', 'failed'][Math.floor(Math.random() * 3)],
      },
      shipping: {
        address: {
          street: `${Math.floor(Math.random() * 9999) + 1} ${['Main', 'Oak', 'Pine', 'Maple', 'Cedar'][Math.floor(Math.random() * 5)]} St`,
          city: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'][Math.floor(Math.random() * 5)],
          state: ['NY', 'CA', 'IL', 'TX', 'AZ'][Math.floor(Math.random() * 5)],
          zipCode: String(Math.floor(Math.random() * 90000) + 10000),
          country: 'US',
        },
        carrier: ['UPS', 'FedEx', 'USPS', 'DHL'][Math.floor(Math.random() * 4)],
        trackingNumber: Math.random() > 0.3 ? `TRK${i}${Math.random().toString(36).substring(2, 10).toUpperCase()}` : null,
        estimatedDelivery: new Date(orderDate.getTime() + Math.random() * 14 * 24 * 60 * 60 * 1000).toISOString(),
      },
      pricing: {
        subtotal: subtotal,
        tax: tax,
        shipping: shipping,
        discount: discount,
        total: total,
      },
      orderDate: orderDate.toISOString(),
      updatedAt: new Date(orderDate.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
      notes: Math.random() > 0.7 ? 'Please leave at front door' : null,
    });
  }

  const data = {
    metadata: {
      generatedAt: new Date().toISOString(),
      schemaVersion: '2.0',
      description: 'E-commerce dataset for testing and development',
      counts: {
        products: products.length,
        users: users.length,
        orders: orders.length,
        categories: categories.length,
      },
    },
    categories: categories,
    products: products,
    users: users,
    orders: orders,
  };

  const outputPath = path.join(__dirname, '..', 'examples', 'large-sample.json');
  console.log(`Writing to ${outputPath}...`);
  fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));

  const stats = fs.statSync(outputPath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`\n✓ Generated ${sizeMB}MB JSON file successfully!`);
  console.log(`  - Products: ${products.length.toLocaleString()}`);
  console.log(`  - Users: ${users.length.toLocaleString()}`);
  console.log(`  - Orders: ${orders.length.toLocaleString()}`);
  console.log(`  - Categories: ${categories.length}`);
  console.log(`\n  To browse: npm run demo`);
  console.log(`  To browse large file: npm run large-demo`);
}

const sizeArg = parseInt(process.argv[2] || '20');
generateLargeJson(sizeArg);
