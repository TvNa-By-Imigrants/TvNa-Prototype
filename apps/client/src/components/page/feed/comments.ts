export type FeedComment = {
  id: string
  author: string
  avatar?: string
  timestamp: string
  text: string
  textKm?: string
}

export const sampleCommentsByPost: Record<string, FeedComment[]> = {
  "feed-1": [
    {
      id: "comment-1",
      author: "Sokha Vanna",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371424/s2zzvioaoig8rwfgwbi7.webp",
      timestamp: "42m",
      text: "The morning air is so fresh there. Happy to see the community coming together!",
      textKm: "ខ្យល់ពេលព្រឹកនៅទីនោះបរិសុទ្ធណាស់។ រីករាយដែលឃើញសហគមន៍ជួបជុំគ្នា!",
    },
    {
      id: "comment-2",
      author: "Lina Chen",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371399/sbdjdep7xmzykdiwdak9.webp",
      timestamp: "18m",
      text: "What time does everyone meet? I would love to join.",
      textKm: "តើអ្នកទាំងអស់គ្នាជួបគ្នាម៉ោងប៉ុន្មាន? ខ្ញុំចង់ចូលរួមដែរ។",
    },
  ],
  "feed-3": [
    {
      id: "comment-3",
      author: "Dara",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371405/rca5e1q6dy4cqhwtzuhi.webp",
      timestamp: "34m",
      text: "The river breeze makes this walk even better at sunset.",
      textKm: "ខ្យល់មាត់ទន្លេធ្វើឲ្យការដើរលេងពេលថ្ងៃលិចកាន់តែស្រួល។",
    },
  ],
  "feed-4": [
    {
      id: "comment-4",
      author: "Sophea",
      avatar: "https://res.cloudinary.com/daqze8ogx/image/upload/v1795371422/jdhsjohou8bcuabgqxgz.webp",
      timestamp: "26m",
      text: "The matcha is lovely and the upstairs seats are great for reading.",
      textKm: "ម៉ាត់ឆាឆ្ងាញ់ ហើយកន្លែងអង្គុយជាន់លើសមស្របសម្រាប់អានសៀវភៅ។",
    },
  ],
}
