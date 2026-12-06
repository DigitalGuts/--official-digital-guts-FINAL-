/* =====================================================================
   DIGITAL GUTS STORE SETTINGS
   This is the one small file you edit for store text. You never need to
   open the big index.html for these things.
   After editing: upload this file to GitHub (same way as before).
   ===================================================================== */
window.DG_STORE = {

  /* Your support email. Put it between the quotes, like "you@example.com".
     Until you do, the pages say the contact email is coming soon. */
  supportEmail: "digitalguts15@gmail.com",

  /* The bar at the top of the shop. Leave "" to hide it. */
  banner: "",

  /* Small note under the cart subtotal. */
  cartNote: "Shipping is calculated at checkout.",

  /* Best sellers first, exact product names. Used by "Popularity" sorting. */
  popularOrder: [],

  /* Force a product into a category, e.g. "Some Product Name": "Hats" */
  categoryOverrides: {},

  /* Products that show a FRONT picture first and a BACK picture when you click the right arrow.
     Add pictures named like:  images/digital-guts-album-hoodie-black-front.jpg
                               images/digital-guts-album-hoodie-black-back.jpg  */
  frontBack: ["Digital Guts Album Hoodie", "Digital Guts Crop Top"],

  /* Products where you supply your own pictures instead of Printful's.
       "product" = one picture:      images/digital-guts-sticker.jpg
       "size"    = one per size:     images/dog-poster-5x7.jpg, images/dog-poster-8-27x11-69.jpg ...
       "color"   = one per color:    images/<product>-<color>.jpg                                      */
  customPictures: {
    "Digital Guts Sticker": "product",
    "Dog Poster": "size"
  },

  /* Extra pictures for a product (like the back of a shirt). Upload the picture
     to your images folder on GitHub, then list it here. Shoppers click the
     arrows to flip through. Example:
       images: {
         "Digital Guts Album Hoodie": { "Black": ["images/album-hoodie-black-back.jpg"] },
         "Digital Guts Album T-Shirt": ["images/album-tee-back.jpg"]   // all colors
       }
  */
  images: {},

  /* Text shown in every product's accordion sections. */
  delivery: [
    "Shipping cost is calculated at checkout based on your location and the items in your order, and you'll see the total before you pay.",
    "Your order ships to the address you enter at checkout. Delivery times depend on the item and your location, and tracking information is sent by email once your order ships. Import duties or taxes may apply to international orders."
  ],
  returns: [
    "If your item arrives damaged, defective, misprinted or isn't what you ordered, contact us within 30 days of delivery with your order number and photos, and we'll review your request.",
    "We can't accept returns or exchanges for size or change of mind. Please check the size options carefully before ordering."
  ],
  production: [
    "Printed and finished by our fulfillment partner. Where an item is made depends on the item and your delivery address."
  ],

  /* Care instructions by type. */
  care: {
    apparel:  ["Machine wash cold, inside out, on a gentle cycle with similar colors.", "Do not bleach. Tumble dry low or hang dry.", "Do not iron or dry clean the print."],
    headwear: ["Spot clean or hand wash cold.", "Air dry. Do not machine dry.", "Do not iron the print."],
    socks:    ["Machine wash cold, inside out, with similar colors.", "Tumble dry low or hang dry.", "Do not bleach or iron."],
    sticker:  ["Apply to a clean, dry, smooth surface.", "Wipe clean with a damp cloth."],
    poster:   ["Frame behind glass for the best protection.", "Keep out of direct sunlight and away from moisture.", "Wipe gently with a dry cloth."],
    flag:     ["Spot clean or hand wash cold.", "Hang dry. Do not iron the print."],
    plush:    ["Surface wash only: spot clean with a damp cloth.", "Air dry. Do not machine wash or tumble dry."]
  },

  /* Product descriptions. The name must match the product name in Printful
     exactly. "description" lines become the bullet list. "care" picks one of
     the care types above. Fabric details are pulled in automatically from the
     product's maker where available. */
  products: {
    "Digital Guts Album Hoodie": {
      description: ["Hoodie featuring the Digital Guts album design.", "Unisex fit."],
      care: "apparel"
    },
    "Digital Guts Dog Hoodie": {
      description: ["Hoodie featuring the Digital Guts dog design.", "Unisex fit."],
      care: "apparel"
    },
    "Peeve The World Hoodie": {
      description: ["Hoodie featuring the Peeve The World design.", "Unisex fit."],
      care: "apparel"
    },
    "Digital Guts Album T-Shirt": {
      description: ["T-shirt featuring the Digital Guts album design.", "Unisex fit."],
      care: "apparel"
    },
    "Digital Guts Dog T-Shirt": {
      description: ["T-shirt featuring the Digital Guts dog design.", "Unisex fit."],
      care: "apparel"
    },
    "Peeve The World T-Shirt": {
      description: ["T-shirt featuring the Peeve The World design.", "Unisex fit."],
      care: "apparel"
    },
    "Digital Guts Crop Top": {
      description: ["Cropped top featuring the Digital Guts design."],
      care: "apparel"
    },
    "Women's Logo Shorts": {
      description: ["Women's shorts featuring the Digital Guts logo."],
      care: "apparel"
    },
    "Digital Guts Hat": {
      description: ["Hat featuring the Digital Guts design.", "One size."],
      care: "headwear"
    },
    "Cuffed Beanie": {
      description: ["Cuffed beanie featuring the Digital Guts design.", "One size."],
      care: "headwear"
    },
    "Digital Guts Logo Socks": {
      description: ["Socks featuring the Digital Guts logo."],
      care: "socks"
    },
    "Digital Guts Sticker": {
      description: ["Digital Guts sticker, available in several sizes."],
      care: "sticker"
    },
    "Digital Guts Logo Sticker": {
      description: ["Digital Guts logo sticker, available in several sizes."],
      care: "sticker"
    },
    "Dog Poster": {
      description: ["Poster featuring the Digital Guts dog artwork, available in several sizes."],
      care: "poster"
    },
    "Peeve The World Flag": {
      description: ["Flag featuring the Peeve The World design."],
      care: "flag"
    },
    "Digital Guts Teddy bear with a t-shirt": {
      description: ["Teddy bear dressed in a Digital Guts t-shirt."],
      care: "plush"
    }
  }
};
