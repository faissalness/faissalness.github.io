const { FakeD1 } = require("./fake_d1");

class JimYassFakeD1 extends FakeD1 {
  constructor() {
    super();
    this.carListings = new Map();
    this.carPhotos = new Map();
    this.carComments = new Map();
    this.carInquiries = new Map();
  }

  prepare(sql) {
    const db = this;
    if (
      !sql.includes("car_listings")
      && !sql.includes("car_photos")
      && !sql.includes("car_comments")
      && !sql.includes("car_inquiries")
    ) {
      return super.prepare(sql);
    }

    let args = [];
    const statement = {
      bind(...values) {
        args = values;
        return statement;
      },
      async first() {
        if (sql.includes("SELECT COUNT(*) AS count FROM car_photos WHERE listing_id = ?")) {
          const count = [...db.carPhotos.values()].filter(p => p.listing_id === args[0]).length;
          return { count };
        }
        if (sql.includes("FROM car_photos WHERE id = ?")) {
          return db.carPhotos.get(args[0]) || null;
        }
        if (sql.includes("SELECT status, owner_uid FROM car_listings WHERE id = ?")) {
          const row = db.carListings.get(args[0]);
          return row ? { status: row.status, owner_uid: row.owner_uid } : null;
        }
        if (sql.includes("SELECT id, owner_uid FROM car_listings WHERE id = ?")) {
          const row = db.carListings.get(args[0]);
          return row ? { id: row.id, owner_uid: row.owner_uid } : null;
        }
        if (sql.includes("SELECT id, status, owner_uid FROM car_listings WHERE id = ?")) {
          const row = db.carListings.get(args[0]);
          return row ? { id: row.id, status: row.status, owner_uid: row.owner_uid } : null;
        }
        if (sql.includes("SELECT * FROM car_listings WHERE id = ?")) {
          return db.carListings.get(args[0]) || null;
        }
        if (sql.includes("SELECT id, author_uid FROM car_comments WHERE id = ? AND listing_id = ?")) {
          const c = db.carComments.get(args[0]);
          return c && c.listing_id === args[1] ? { id: c.id, author_uid: c.author_uid } : null;
        }
        if (sql.includes("SELECT id, owner_uid FROM car_inquiries WHERE id = ?")) {
          const inq = db.carInquiries.get(args[0]);
          return inq ? { id: inq.id, owner_uid: inq.owner_uid } : null;
        }
        return null;
      },
      async run() {
        if (sql.includes("INSERT INTO car_listings")) {
          const [
            id, owner_uid, title, make, model, year, price, currency,
            mileage, drivetrain, fuel_type, transmission, horsepower,
            exterior_color, location, description, specs_json, status,
            featured, created_at, updated_at, published_at
          ] = args;
          db.carListings.set(id, {
            id, owner_uid, title, make, model, year, price, currency,
            mileage, drivetrain, fuel_type, transmission, horsepower,
            exterior_color, location, description, specs_json, status,
            featured, created_at, updated_at, published_at
          });
        } else if (sql.includes("UPDATE car_listings SET status = ?, updated_at = ?, published_at = ?")) {
          const [status, updated_at, published_at, id, owner_uid] = args;
          const row = db.carListings.get(id);
          if (row && row.owner_uid === owner_uid) {
            row.status = status;
            row.updated_at = updated_at;
            row.published_at = published_at;
          }
        } else if (sql.includes("UPDATE car_listings SET")) {
          const [
            title, make, model, year, price, currency, mileage,
            drivetrain, fuel_type, transmission, horsepower, exterior_color,
            location, description, specs_json, status, featured,
            updated_at, published_at, id, owner_uid
          ] = args;
          const row = db.carListings.get(id);
          if (row && row.owner_uid === owner_uid) {
            Object.assign(row, {
              title, make, model, year, price, currency, mileage,
              drivetrain, fuel_type, transmission, horsepower, exterior_color,
              location, description, specs_json, status, featured,
              updated_at, published_at
            });
          }
        } else if (sql.includes("DELETE FROM car_listings")) {
          const [id, owner_uid] = args;
          const row = db.carListings.get(id);
          if (row && row.owner_uid === owner_uid) db.carListings.delete(id);
        } else if (sql.includes("INSERT INTO car_photos")) {
          const [id, listing_id, owner_uid, sort_order, caption, mime_type, image_data, size, created_at] = args;
          db.carPhotos.set(id, { id, listing_id, owner_uid, sort_order, caption, mime_type, image_data, size, created_at });
        } else if (sql.includes("UPDATE car_photos SET caption = ?")) {
          const [caption, id, listing_id] = args;
          const p = db.carPhotos.get(id);
          if (p && p.listing_id === listing_id) p.caption = caption;
        } else if (sql.includes("UPDATE car_photos SET sort_order = ?")) {
          const [sort_order, id, listing_id] = args;
          const p = db.carPhotos.get(id);
          if (p && p.listing_id === listing_id) p.sort_order = sort_order;
        } else if (sql.includes("DELETE FROM car_photos WHERE id = ?")) {
          const [id, listing_id] = args;
          const p = db.carPhotos.get(id);
          if (p && p.listing_id === listing_id) db.carPhotos.delete(id);
        } else if (sql.includes("DELETE FROM car_photos WHERE listing_id = ?")) {
          for (const [id, p] of db.carPhotos) if (p.listing_id === args[0]) db.carPhotos.delete(id);
        } else if (sql.includes("INSERT INTO car_comments")) {
          const [id, listing_id, author_uid, author_name, body, created_at] = args;
          db.carComments.set(id, { id, listing_id, author_uid, author_name, body, created_at });
        } else if (sql.includes("DELETE FROM car_comments WHERE id = ?")) {
          const [id, listing_id] = args;
          const c = db.carComments.get(id);
          if (c && c.listing_id === listing_id) db.carComments.delete(id);
        } else if (sql.includes("DELETE FROM car_comments WHERE listing_id = ?")) {
          for (const [id, c] of db.carComments) if (c.listing_id === args[0]) db.carComments.delete(id);
        } else if (sql.includes("INSERT INTO car_inquiries")) {
          const [
            id, listing_id, owner_uid, requester_uid, requester_name,
            requester_email, inquiry_type, offer_price, preferred_contact,
            message, delivery_status, delivery_error, created_at
          ] = args;
          db.carInquiries.set(id, {
            id, listing_id, owner_uid, requester_uid, requester_name,
            requester_email, inquiry_type, offer_price, preferred_contact,
            message, delivery_status, delivery_error, status: "new", created_at
          });
        } else if (sql.includes("UPDATE car_inquiries SET status = ?")) {
          const [status, id, owner_uid] = args;
          const inq = db.carInquiries.get(id);
          if (inq && inq.owner_uid === owner_uid) inq.status = status;
        } else if (sql.includes("DELETE FROM car_inquiries WHERE listing_id = ?")) {
          for (const [id, i] of db.carInquiries) if (i.listing_id === args[0]) db.carInquiries.delete(id);
        }
        return { success: true };
      },
      async all() {
        if (sql.includes("FROM car_listings WHERE status = 'published'")) {
          return {
            results: [...db.carListings.values()]
              .filter(r => r.status === "published")
              .sort((a, b) => b.created_at - a.created_at)
          };
        }
        if (sql.includes("FROM car_listings ORDER BY")) {
          return {
            results: [...db.carListings.values()].sort((a, b) => b.created_at - a.created_at)
          };
        }
        if (sql.includes("FROM car_photos WHERE listing_id = ?")) {
          return {
            results: [...db.carPhotos.values()]
              .filter(p => p.listing_id === args[0])
              .sort((a, b) => a.sort_order - b.sort_order || a.created_at - b.created_at)
          };
        }
        if (sql.includes("FROM car_photos ORDER BY")) {
          return {
            results: [...db.carPhotos.values()].sort((a, b) => a.sort_order - b.sort_order || a.created_at - b.created_at)
          };
        }
        if (sql.includes("FROM car_comments WHERE listing_id = ? ORDER BY created_at DESC")) {
          return {
            results: [...db.carComments.values()]
              .filter(c => c.listing_id === args[0])
              .sort((a, b) => b.created_at - a.created_at)
              .slice(0, 10)
          };
        }
        if (sql.includes("FROM car_comments WHERE listing_id = ? ORDER BY created_at ASC")) {
          return {
            results: [...db.carComments.values()]
              .filter(c => c.listing_id === args[0])
              .sort((a, b) => a.created_at - b.created_at)
              .map(c => ({
                id: c.id,
                listingId: c.listing_id,
                authorUid: c.author_uid,
                authorName: c.author_name,
                body: c.body,
                createdAt: c.created_at
              }))
          };
        }
        if (sql.includes("FROM car_comments")) {
          return { results: [...db.carComments.values()] };
        }
        if (sql.includes("FROM car_inquiries i LEFT JOIN car_listings") && sql.includes("WHERE i.requester_uid = ?")) {
          return {
            results: [...db.carInquiries.values()]
              .filter(i => i.requester_uid === args[0])
              .sort((a, b) => b.created_at - a.created_at)
              .map(i => {
                const l = db.carListings.get(i.listing_id);
                return {
                  id: i.id,
                  listingId: i.listing_id,
                  listingTitle: l?.title || null,
                  make: l?.make || null,
                  model: l?.model || null,
                  year: l?.year || null,
                  currency: l?.currency || "USD",
                  inquiryType: i.inquiry_type,
                  offerPrice: i.offer_price,
                  preferredContact: i.preferred_contact,
                  message: i.message,
                  deliveryStatus: i.delivery_status,
                  status: i.status,
                  createdAt: i.created_at
                };
              })
          };
        }
        if (sql.includes("FROM car_inquiries i LEFT JOIN car_listings") && sql.includes("WHERE i.owner_uid = ?")) {
          return {
            results: [...db.carInquiries.values()]
              .filter(i => i.owner_uid === args[0])
              .sort((a, b) => b.created_at - a.created_at)
              .map(i => {
                const l = db.carListings.get(i.listing_id);
                return {
                  id: i.id,
                  listingId: i.listing_id,
                  listingTitle: l?.title || null,
                  make: l?.make || null,
                  model: l?.model || null,
                  year: l?.year || null,
                  currency: l?.currency || "USD",
                  requesterUid: i.requester_uid,
                  requesterName: i.requester_name,
                  requesterEmail: i.requester_email,
                  inquiryType: i.inquiry_type,
                  offerPrice: i.offer_price,
                  preferredContact: i.preferred_contact,
                  message: i.message,
                  deliveryStatus: i.delivery_status,
                  status: i.status,
                  createdAt: i.created_at
                };
              })
          };
        }
        return { results: [] };
      }
    };
    return statement;
  }
}

module.exports = { JimYassFakeD1 };
