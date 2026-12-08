# Use a pinned Node.js image supported by the template's current toolchain.
FROM public.ecr.aws/docker/library/node:24

WORKDIR /app

# The course grader builds this image after cloning the repository. Clone the
# submitted public repository inside the image as required by the assignment.
RUN git clone https://github.com/123457898/bth012-assignment1.git .

# Install the exact dependency versions used for development and tests.
RUN npm ci

ENTRYPOINT ["node", "src/index.js"]
