const swaggerJsdoc = require('swagger-jsdoc');

/**
 * Swagger/OpenAPI configuration for Social API
 * Generates spec from JSDoc @swagger annotations in route files
 */
const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Social API',
            version: '2.0.0',
            description: 'Social media platform REST API — nightclub-themed social app. Login via POST /api/user/login → copy the JWT token → click Authorize 🔒 → paste to test authenticated endpoints.',
            contact: { name: 'Social Dev Team' },
        },
        servers: [
            {
                url: `http://localhost:${process.env.PORT || 4000}`,
                description: 'Development server',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Login via POST /api/user/login → copy the token from the response → click "Authorize" → paste the token (without "Bearer " prefix)',
                },
            },
            schemas: {
                User: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: '507f1f77bcf86cd799439011' },
                        email: { type: 'string', format: 'email', example: 'user@example.com' },
                        firstName: { type: 'string', example: 'John', nullable: true },
                        lastName: { type: 'string', example: 'Doe', nullable: true },
                        bio: { type: 'string', example: 'Hello, world!', nullable: true },
                        avatar: { type: 'string', example: 'abc123def456.jpg', nullable: true },
                        authProvider: { type: 'string', enum: ['local', 'google'], example: 'local' },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' },
                    },
                },
                PostImage: {
                    type: 'object',
                    properties: {
                        fileId: { type: 'string', example: '507f1f77bcf86cd799439011' },
                        filename: { type: 'string', example: 'abc123def456.jpg' },
                        contentType: { type: 'string', example: 'image/jpeg' },
                        size: { type: 'number', example: 204800 },
                    },
                },
                Post: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string', example: '507f1f77bcf86cd799439011' },
                        title: { type: 'string', example: 'My First Post' },
                        content: { type: 'string', example: 'This is the content of my first post on Social.' },
                        user_id: { $ref: '#/components/schemas/User' },
                        images: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/PostImage' },
                        },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' },
                    },
                },
                PaginationMeta: {
                    type: 'object',
                    properties: {
                        page: { type: 'number', example: 1 },
                        limit: { type: 'number', example: 10 },
                        total: { type: 'number', example: 42 },
                        pages: { type: 'number', example: 5 },
                    },
                },
                ApiResponse: {
                    type: 'object',
                    properties: {
                        status: { type: 'string', example: 'success' },
                        message: { type: 'string', example: 'Operation completed successfully' },
                        data: { type: 'object' },
                    },
                },
                ApiError: {
                    type: 'object',
                    properties: {
                        status: { type: 'string', example: 'error' },
                        message: { type: 'string', example: 'Something went wrong' },
                    },
                },
            },
        },
        security: [{ bearerAuth: [] }],
    },
    apis: ['./routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
